//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_handover_delivery_dto.g.dart';

/// LearnerMembershipHandoverDeliveryDto
///
/// Properties:
/// * [status] - Sandbox adapter: always not_dispatched
/// * [reference]
@BuiltValue()
abstract class LearnerMembershipHandoverDeliveryDto
    implements
        Built<
          LearnerMembershipHandoverDeliveryDto,
          LearnerMembershipHandoverDeliveryDtoBuilder
        > {
  /// Sandbox adapter: always not_dispatched
  @BuiltValueField(wireName: r'status')
  LearnerMembershipHandoverDeliveryDtoStatusEnum get status;
  // enum statusEnum {  not_dispatched,  dispatched,  };

  @BuiltValueField(wireName: r'reference')
  String? get reference;

  LearnerMembershipHandoverDeliveryDto._();

  factory LearnerMembershipHandoverDeliveryDto([
    void updates(LearnerMembershipHandoverDeliveryDtoBuilder b),
  ]) = _$LearnerMembershipHandoverDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipHandoverDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipHandoverDeliveryDto> get serializer =>
      _$LearnerMembershipHandoverDeliveryDtoSerializer();
}

class _$LearnerMembershipHandoverDeliveryDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipHandoverDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipHandoverDeliveryDto,
    _$LearnerMembershipHandoverDeliveryDto,
  ];

  @override
  final String wireName = r'LearnerMembershipHandoverDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipHandoverDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        LearnerMembershipHandoverDeliveryDtoStatusEnum,
      ),
    );
    yield r'reference';
    yield object.reference == null
        ? null
        : serializers.serialize(
            object.reference,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipHandoverDeliveryDto object, {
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
    required LearnerMembershipHandoverDeliveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHandoverDeliveryDtoStatusEnum,
                    ),
                  )
                  as LearnerMembershipHandoverDeliveryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipHandoverDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipHandoverDeliveryDtoBuilder();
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

class LearnerMembershipHandoverDeliveryDtoStatusEnum extends EnumClass {
  /// Sandbox adapter: always not_dispatched
  @BuiltValueEnumConst(wireName: r'not_dispatched')
  static const LearnerMembershipHandoverDeliveryDtoStatusEnum notDispatched =
      _$learnerMembershipHandoverDeliveryDtoStatusEnum_notDispatched;

  /// Sandbox adapter: always not_dispatched
  @BuiltValueEnumConst(wireName: r'dispatched')
  static const LearnerMembershipHandoverDeliveryDtoStatusEnum dispatched =
      _$learnerMembershipHandoverDeliveryDtoStatusEnum_dispatched;

  static Serializer<LearnerMembershipHandoverDeliveryDtoStatusEnum>
  get serializer => _$learnerMembershipHandoverDeliveryDtoStatusEnumSerializer;

  const LearnerMembershipHandoverDeliveryDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverDeliveryDtoStatusEnum> get values =>
      _$learnerMembershipHandoverDeliveryDtoStatusEnumValues;
  static LearnerMembershipHandoverDeliveryDtoStatusEnum valueOf(String name) =>
      _$learnerMembershipHandoverDeliveryDtoStatusEnumValueOf(name);
}
