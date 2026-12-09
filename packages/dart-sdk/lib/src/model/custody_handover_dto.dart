//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'custody_handover_dto.g.dart';

/// CustodyHandoverDto
///
/// Properties:
/// * [intentId] - Stable operation id (idempotency)
/// * [assetId]
/// * [baseCustodyVersion] - Custody version the caller observed
/// * [sourceOrganizationId] - Releasing school leaf
/// * [destinationOrganizationId] - Receiving school leaf
/// * [receiverRef] - Receiving principal (profile id)
/// * [reservationId] - Reservation reference, if any
@BuiltValue()
abstract class CustodyHandoverDto
    implements Built<CustodyHandoverDto, CustodyHandoverDtoBuilder> {
  /// Stable operation id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assetId')
  String get assetId;

  /// Custody version the caller observed
  @BuiltValueField(wireName: r'baseCustodyVersion')
  num get baseCustodyVersion;

  /// Releasing school leaf
  @BuiltValueField(wireName: r'sourceOrganizationId')
  String get sourceOrganizationId;

  /// Receiving school leaf
  @BuiltValueField(wireName: r'destinationOrganizationId')
  String get destinationOrganizationId;

  /// Receiving principal (profile id)
  @BuiltValueField(wireName: r'receiverRef')
  String? get receiverRef;

  /// Reservation reference, if any
  @BuiltValueField(wireName: r'reservationId')
  String? get reservationId;

  CustodyHandoverDto._();

  factory CustodyHandoverDto([void updates(CustodyHandoverDtoBuilder b)]) =
      _$CustodyHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CustodyHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CustodyHandoverDto> get serializer =>
      _$CustodyHandoverDtoSerializer();
}

class _$CustodyHandoverDtoSerializer
    implements PrimitiveSerializer<CustodyHandoverDto> {
  @override
  final Iterable<Type> types = const [CustodyHandoverDto, _$CustodyHandoverDto];

  @override
  final String wireName = r'CustodyHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CustodyHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assetId';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'baseCustodyVersion';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
    yield r'sourceOrganizationId';
    yield serializers.serialize(
      object.sourceOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'destinationOrganizationId';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    if (object.receiverRef != null) {
      yield r'receiverRef';
      yield serializers.serialize(
        object.receiverRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.reservationId != null) {
      yield r'reservationId';
      yield serializers.serialize(
        object.reservationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CustodyHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CustodyHandoverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'assetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'baseCustodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
          break;
        case r'sourceOrganizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceOrganizationId = valueDes;
          break;
        case r'destinationOrganizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'receiverRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiverRef = valueDes;
          break;
        case r'reservationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CustodyHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CustodyHandoverDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
