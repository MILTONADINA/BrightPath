//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'place_hold_dto.g.dart';

/// PlaceHoldDto
///
/// Properties:
/// * [purpose]
/// * [retentionAuthorityRef] - Reference to the retention authority that governs the hold
/// * [legalHold] - A legal hold blocks release. The spec names the hold but not who sets it; see PR notes.
/// * [intentId] - Placement intent
@BuiltValue()
abstract class PlaceHoldDto
    implements Built<PlaceHoldDto, PlaceHoldDtoBuilder> {
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Reference to the retention authority that governs the hold
  @BuiltValueField(wireName: r'retention_authority_ref')
  String get retentionAuthorityRef;

  /// A legal hold blocks release. The spec names the hold but not who sets it; see PR notes.
  @BuiltValueField(wireName: r'legal_hold')
  bool? get legalHold;

  /// Placement intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PlaceHoldDto._();

  factory PlaceHoldDto([void updates(PlaceHoldDtoBuilder b)]) = _$PlaceHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlaceHoldDtoBuilder b) => b..legalHold = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlaceHoldDto> get serializer => _$PlaceHoldDtoSerializer();
}

class _$PlaceHoldDtoSerializer implements PrimitiveSerializer<PlaceHoldDto> {
  @override
  final Iterable<Type> types = const [PlaceHoldDto, _$PlaceHoldDto];

  @override
  final String wireName = r'PlaceHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlaceHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'retention_authority_ref';
    yield serializers.serialize(
      object.retentionAuthorityRef,
      specifiedType: const FullType(String),
    );
    if (object.legalHold != null) {
      yield r'legal_hold';
      yield serializers.serialize(
        object.legalHold,
        specifiedType: const FullType(bool),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlaceHoldDto object, {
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
    required PlaceHoldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'retention_authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionAuthorityRef = valueDes;
          break;
        case r'legal_hold':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.legalHold = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlaceHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlaceHoldDtoBuilder();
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
