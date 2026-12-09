//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_outbox_enqueue_dto.g.dart';

/// CommOutboxEnqueueDto
///
/// Properties:
/// * [intentId] - Idempotency key for this batch
/// * [organizationId] - School the message is sent for
/// * [purpose] - Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
/// * [body] - SMS body
/// * [learnerRefs] - Learners whose recipients (by relationship) receive the message
@BuiltValue()
abstract class CommOutboxEnqueueDto
    implements Built<CommOutboxEnqueueDto, CommOutboxEnqueueDtoBuilder> {
  /// Idempotency key for this batch
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School the message is sent for
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
  @BuiltValueField(wireName: r'purpose')
  CommOutboxEnqueueDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  /// SMS body
  @BuiltValueField(wireName: r'body')
  String get body;

  /// Learners whose recipients (by relationship) receive the message
  @BuiltValueField(wireName: r'learner_refs')
  BuiltList<String> get learnerRefs;

  CommOutboxEnqueueDto._();

  factory CommOutboxEnqueueDto([void updates(CommOutboxEnqueueDtoBuilder b)]) =
      _$CommOutboxEnqueueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommOutboxEnqueueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommOutboxEnqueueDto> get serializer =>
      _$CommOutboxEnqueueDtoSerializer();
}

class _$CommOutboxEnqueueDtoSerializer
    implements PrimitiveSerializer<CommOutboxEnqueueDto> {
  @override
  final Iterable<Type> types = const [
    CommOutboxEnqueueDto,
    _$CommOutboxEnqueueDto,
  ];

  @override
  final String wireName = r'CommOutboxEnqueueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommOutboxEnqueueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CommOutboxEnqueueDtoPurposeEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'learner_refs';
    yield serializers.serialize(
      object.learnerRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommOutboxEnqueueDto object, {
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
    required CommOutboxEnqueueDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommOutboxEnqueueDtoPurposeEnum,
                    ),
                  )
                  as CommOutboxEnqueueDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'learner_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.learnerRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommOutboxEnqueueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommOutboxEnqueueDtoBuilder();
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

class CommOutboxEnqueueDtoPurposeEnum extends EnumClass {
  /// Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommOutboxEnqueueDtoPurposeEnum guardianMessaging =
      _$commOutboxEnqueueDtoPurposeEnum_guardianMessaging;

  /// Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommOutboxEnqueueDtoPurposeEnum payerNotices =
      _$commOutboxEnqueueDtoPurposeEnum_payerNotices;

  /// Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommOutboxEnqueueDtoPurposeEnum pickupCoordination =
      _$commOutboxEnqueueDtoPurposeEnum_pickupCoordination;

  /// Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommOutboxEnqueueDtoPurposeEnum emergencyContact =
      _$commOutboxEnqueueDtoPurposeEnum_emergencyContact;

  static Serializer<CommOutboxEnqueueDtoPurposeEnum> get serializer =>
      _$commOutboxEnqueueDtoPurposeEnumSerializer;

  const CommOutboxEnqueueDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommOutboxEnqueueDtoPurposeEnum> get values =>
      _$commOutboxEnqueueDtoPurposeEnumValues;
  static CommOutboxEnqueueDtoPurposeEnum valueOf(String name) =>
      _$commOutboxEnqueueDtoPurposeEnumValueOf(name);
}
