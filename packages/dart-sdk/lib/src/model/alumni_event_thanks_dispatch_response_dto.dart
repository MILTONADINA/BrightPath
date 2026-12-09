//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_thanks_dispatch_response_dto.g.dart';

/// AlumniEventThanksDispatchResponseDto
///
/// Properties:
/// * [thanksId]
/// * [dispatchId]
/// * [deliveryIdentity] - Stable delivery identity reused by every retry
/// * [deliveryState] - SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry
@BuiltValue()
abstract class AlumniEventThanksDispatchResponseDto
    implements
        Built<
          AlumniEventThanksDispatchResponseDto,
          AlumniEventThanksDispatchResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'thanks_id')
  String get thanksId;

  @BuiltValueField(wireName: r'dispatch_id')
  String get dispatchId;

  /// Stable delivery identity reused by every retry
  @BuiltValueField(wireName: r'delivery_identity')
  String get deliveryIdentity;

  /// SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry
  @BuiltValueField(wireName: r'delivery_state')
  AlumniEventThanksDispatchResponseDtoDeliveryStateEnum get deliveryState;
  // enum deliveryStateEnum {  PENDING,  SENT,  FAILED,  };

  AlumniEventThanksDispatchResponseDto._();

  factory AlumniEventThanksDispatchResponseDto([
    void updates(AlumniEventThanksDispatchResponseDtoBuilder b),
  ]) = _$AlumniEventThanksDispatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventThanksDispatchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventThanksDispatchResponseDto> get serializer =>
      _$AlumniEventThanksDispatchResponseDtoSerializer();
}

class _$AlumniEventThanksDispatchResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventThanksDispatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventThanksDispatchResponseDto,
    _$AlumniEventThanksDispatchResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventThanksDispatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventThanksDispatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'thanks_id';
    yield serializers.serialize(
      object.thanksId,
      specifiedType: const FullType(String),
    );
    yield r'dispatch_id';
    yield serializers.serialize(
      object.dispatchId,
      specifiedType: const FullType(String),
    );
    yield r'delivery_identity';
    yield serializers.serialize(
      object.deliveryIdentity,
      specifiedType: const FullType(String),
    );
    yield r'delivery_state';
    yield serializers.serialize(
      object.deliveryState,
      specifiedType: const FullType(
        AlumniEventThanksDispatchResponseDtoDeliveryStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventThanksDispatchResponseDto object, {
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
    required AlumniEventThanksDispatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'thanks_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.thanksId = valueDes;
          break;
        case r'dispatch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dispatchId = valueDes;
          break;
        case r'delivery_identity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryIdentity = valueDes;
          break;
        case r'delivery_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventThanksDispatchResponseDtoDeliveryStateEnum,
                    ),
                  )
                  as AlumniEventThanksDispatchResponseDtoDeliveryStateEnum;
          result.deliveryState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventThanksDispatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventThanksDispatchResponseDtoBuilder();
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

class AlumniEventThanksDispatchResponseDtoDeliveryStateEnum extends EnumClass {
  /// SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const AlumniEventThanksDispatchResponseDtoDeliveryStateEnum PENDING =
      _$alumniEventThanksDispatchResponseDtoDeliveryStateEnum_PENDING;

  /// SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry
  @BuiltValueEnumConst(wireName: r'SENT')
  static const AlumniEventThanksDispatchResponseDtoDeliveryStateEnum SENT =
      _$alumniEventThanksDispatchResponseDtoDeliveryStateEnum_SENT;

  /// SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const AlumniEventThanksDispatchResponseDtoDeliveryStateEnum FAILED =
      _$alumniEventThanksDispatchResponseDtoDeliveryStateEnum_FAILED;

  static Serializer<AlumniEventThanksDispatchResponseDtoDeliveryStateEnum>
  get serializer =>
      _$alumniEventThanksDispatchResponseDtoDeliveryStateEnumSerializer;

  const AlumniEventThanksDispatchResponseDtoDeliveryStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventThanksDispatchResponseDtoDeliveryStateEnum>
  get values => _$alumniEventThanksDispatchResponseDtoDeliveryStateEnumValues;
  static AlumniEventThanksDispatchResponseDtoDeliveryStateEnum valueOf(
    String name,
  ) => _$alumniEventThanksDispatchResponseDtoDeliveryStateEnumValueOf(name);
}
