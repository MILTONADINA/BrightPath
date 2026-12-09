//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_open_dto.g.dart';

/// LearnerMembershipTransferOpenDto
///
/// Properties:
/// * [direction] - out: this leaf is the source; in: this leaf is the destination
/// * [learnerId] - Local learner (transfer-out only)
/// * [counterpartRef] - Opaque reference to the external counterpart institution
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferOpenDto
    implements
        Built<
          LearnerMembershipTransferOpenDto,
          LearnerMembershipTransferOpenDtoBuilder
        > {
  /// out: this leaf is the source; in: this leaf is the destination
  @BuiltValueField(wireName: r'direction')
  LearnerMembershipTransferOpenDtoDirectionEnum get direction;
  // enum directionEnum {  out,  in,  };

  /// Local learner (transfer-out only)
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  /// Opaque reference to the external counterpart institution
  @BuiltValueField(wireName: r'counterpart_ref')
  String get counterpartRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferOpenDto._();

  factory LearnerMembershipTransferOpenDto([
    void updates(LearnerMembershipTransferOpenDtoBuilder b),
  ]) = _$LearnerMembershipTransferOpenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferOpenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferOpenDto> get serializer =>
      _$LearnerMembershipTransferOpenDtoSerializer();
}

class _$LearnerMembershipTransferOpenDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferOpenDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferOpenDto,
    _$LearnerMembershipTransferOpenDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferOpenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferOpenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(
        LearnerMembershipTransferOpenDtoDirectionEnum,
      ),
    );
    if (object.learnerId != null) {
      yield r'learner_id';
      yield serializers.serialize(
        object.learnerId,
        specifiedType: const FullType(String),
      );
    }
    yield r'counterpart_ref';
    yield serializers.serialize(
      object.counterpartRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferOpenDto object, {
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
    required LearnerMembershipTransferOpenDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferOpenDtoDirectionEnum,
                    ),
                  )
                  as LearnerMembershipTransferOpenDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'counterpart_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.counterpartRef = valueDes;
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
  LearnerMembershipTransferOpenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferOpenDtoBuilder();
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

class LearnerMembershipTransferOpenDtoDirectionEnum extends EnumClass {
  /// out: this leaf is the source; in: this leaf is the destination
  @BuiltValueEnumConst(wireName: r'out')
  static const LearnerMembershipTransferOpenDtoDirectionEnum out_ =
      _$learnerMembershipTransferOpenDtoDirectionEnum_out_;

  /// out: this leaf is the source; in: this leaf is the destination
  @BuiltValueEnumConst(wireName: r'in')
  static const LearnerMembershipTransferOpenDtoDirectionEnum in_ =
      _$learnerMembershipTransferOpenDtoDirectionEnum_in_;

  static Serializer<LearnerMembershipTransferOpenDtoDirectionEnum>
  get serializer => _$learnerMembershipTransferOpenDtoDirectionEnumSerializer;

  const LearnerMembershipTransferOpenDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferOpenDtoDirectionEnum> get values =>
      _$learnerMembershipTransferOpenDtoDirectionEnumValues;
  static LearnerMembershipTransferOpenDtoDirectionEnum valueOf(String name) =>
      _$learnerMembershipTransferOpenDtoDirectionEnumValueOf(name);
}
