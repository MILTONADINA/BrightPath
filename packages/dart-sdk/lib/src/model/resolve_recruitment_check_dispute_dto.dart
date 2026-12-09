//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'resolve_recruitment_check_dispute_dto.g.dart';

/// ResolveRecruitmentCheckDisputeDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same resolution.
/// * [outcome]
@BuiltValue()
abstract class ResolveRecruitmentCheckDisputeDto
    implements
        Built<
          ResolveRecruitmentCheckDisputeDto,
          ResolveRecruitmentCheckDisputeDtoBuilder
        > {
  /// Client intent id; a replay returns the same resolution.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  ResolveRecruitmentCheckDisputeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  allow,  uphold,  };

  ResolveRecruitmentCheckDisputeDto._();

  factory ResolveRecruitmentCheckDisputeDto([
    void updates(ResolveRecruitmentCheckDisputeDtoBuilder b),
  ]) = _$ResolveRecruitmentCheckDisputeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResolveRecruitmentCheckDisputeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResolveRecruitmentCheckDisputeDto> get serializer =>
      _$ResolveRecruitmentCheckDisputeDtoSerializer();
}

class _$ResolveRecruitmentCheckDisputeDtoSerializer
    implements PrimitiveSerializer<ResolveRecruitmentCheckDisputeDto> {
  @override
  final Iterable<Type> types = const [
    ResolveRecruitmentCheckDisputeDto,
    _$ResolveRecruitmentCheckDisputeDto,
  ];

  @override
  final String wireName = r'ResolveRecruitmentCheckDisputeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResolveRecruitmentCheckDisputeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        ResolveRecruitmentCheckDisputeDtoOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResolveRecruitmentCheckDisputeDto object, {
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
    required ResolveRecruitmentCheckDisputeDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResolveRecruitmentCheckDisputeDtoOutcomeEnum,
                    ),
                  )
                  as ResolveRecruitmentCheckDisputeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResolveRecruitmentCheckDisputeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResolveRecruitmentCheckDisputeDtoBuilder();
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

class ResolveRecruitmentCheckDisputeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allow')
  static const ResolveRecruitmentCheckDisputeDtoOutcomeEnum allow =
      _$resolveRecruitmentCheckDisputeDtoOutcomeEnum_allow;
  @BuiltValueEnumConst(wireName: r'uphold')
  static const ResolveRecruitmentCheckDisputeDtoOutcomeEnum uphold =
      _$resolveRecruitmentCheckDisputeDtoOutcomeEnum_uphold;

  static Serializer<ResolveRecruitmentCheckDisputeDtoOutcomeEnum>
  get serializer => _$resolveRecruitmentCheckDisputeDtoOutcomeEnumSerializer;

  const ResolveRecruitmentCheckDisputeDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<ResolveRecruitmentCheckDisputeDtoOutcomeEnum> get values =>
      _$resolveRecruitmentCheckDisputeDtoOutcomeEnumValues;
  static ResolveRecruitmentCheckDisputeDtoOutcomeEnum valueOf(String name) =>
      _$resolveRecruitmentCheckDisputeDtoOutcomeEnumValueOf(name);
}
