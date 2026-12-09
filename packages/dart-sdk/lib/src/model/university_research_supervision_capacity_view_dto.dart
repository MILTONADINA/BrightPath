//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_research_supervision_rule_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_research_supervision_conflict_flags_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_supervision_capacity_view_dto.g.dart';

/// UniversityResearchSupervisionCapacityViewDto
///
/// Properties:
/// * [projectId]
/// * [supervisorId]
/// * [state]
/// * [rule] - The current effective programme rule; NULL when RULE_MISSING
/// * [activeCount] - Active, effective-dated assignments of this supervisor in the school (the count the assignment check uses)
/// * [remaining] - capacity - active_count; NULL unless a capacity is decided
/// * [conflicts]
/// * [asOf]
@BuiltValue()
abstract class UniversityResearchSupervisionCapacityViewDto
    implements
        Built<
          UniversityResearchSupervisionCapacityViewDto,
          UniversityResearchSupervisionCapacityViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'supervisor_id')
  String get supervisorId;

  @BuiltValueField(wireName: r'state')
  UniversityResearchSupervisionCapacityViewDtoStateEnum get state;
  // enum stateEnum {  RULE_MISSING,  CAPACITY_UNDECIDED,  WITHIN_CAPACITY,  AT_CAPACITY,  };

  /// The current effective programme rule; NULL when RULE_MISSING
  @BuiltValueField(wireName: r'rule')
  UniversityResearchSupervisionRuleViewDto? get rule;

  /// Active, effective-dated assignments of this supervisor in the school (the count the assignment check uses)
  @BuiltValueField(wireName: r'active_count')
  num get activeCount;

  /// capacity - active_count; NULL unless a capacity is decided
  @BuiltValueField(wireName: r'remaining')
  int? get remaining;

  @BuiltValueField(wireName: r'conflicts')
  UniversityResearchSupervisionConflictFlagsDto get conflicts;

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  UniversityResearchSupervisionCapacityViewDto._();

  factory UniversityResearchSupervisionCapacityViewDto([
    void updates(UniversityResearchSupervisionCapacityViewDtoBuilder b),
  ]) = _$UniversityResearchSupervisionCapacityViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchSupervisionCapacityViewDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchSupervisionCapacityViewDto>
  get serializer => _$UniversityResearchSupervisionCapacityViewDtoSerializer();
}

class _$UniversityResearchSupervisionCapacityViewDtoSerializer
    implements
        PrimitiveSerializer<UniversityResearchSupervisionCapacityViewDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchSupervisionCapacityViewDto,
    _$UniversityResearchSupervisionCapacityViewDto,
  ];

  @override
  final String wireName = r'UniversityResearchSupervisionCapacityViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchSupervisionCapacityViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'supervisor_id';
    yield serializers.serialize(
      object.supervisorId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        UniversityResearchSupervisionCapacityViewDtoStateEnum,
      ),
    );
    yield r'rule';
    yield object.rule == null
        ? null
        : serializers.serialize(
            object.rule,
            specifiedType: const FullType.nullable(
              UniversityResearchSupervisionRuleViewDto,
            ),
          );
    yield r'active_count';
    yield serializers.serialize(
      object.activeCount,
      specifiedType: const FullType(num),
    );
    yield r'remaining';
    yield object.remaining == null
        ? null
        : serializers.serialize(
            object.remaining,
            specifiedType: const FullType.nullable(int),
          );
    yield r'conflicts';
    yield serializers.serialize(
      object.conflicts,
      specifiedType: const FullType(
        UniversityResearchSupervisionConflictFlagsDto,
      ),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchSupervisionCapacityViewDto object, {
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
    required UniversityResearchSupervisionCapacityViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'supervisor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchSupervisionCapacityViewDtoStateEnum,
                    ),
                  )
                  as UniversityResearchSupervisionCapacityViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      UniversityResearchSupervisionRuleViewDto,
                    ),
                  )
                  as UniversityResearchSupervisionRuleViewDto?;
          if (valueDes == null) continue;
          result.rule.replace(valueDes);
          break;
        case r'active_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeCount = valueDes;
          break;
        case r'remaining':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.remaining = valueDes;
          break;
        case r'conflicts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchSupervisionConflictFlagsDto,
                    ),
                  )
                  as UniversityResearchSupervisionConflictFlagsDto;
          result.conflicts.replace(valueDes);
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchSupervisionCapacityViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchSupervisionCapacityViewDtoBuilder();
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

class UniversityResearchSupervisionCapacityViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RULE_MISSING')
  static const UniversityResearchSupervisionCapacityViewDtoStateEnum
  RULE_MISSING =
      _$universityResearchSupervisionCapacityViewDtoStateEnum_RULE_MISSING;
  @BuiltValueEnumConst(wireName: r'CAPACITY_UNDECIDED')
  static const UniversityResearchSupervisionCapacityViewDtoStateEnum
  CAPACITY_UNDECIDED =
      _$universityResearchSupervisionCapacityViewDtoStateEnum_CAPACITY_UNDECIDED;
  @BuiltValueEnumConst(wireName: r'WITHIN_CAPACITY')
  static const UniversityResearchSupervisionCapacityViewDtoStateEnum
  WITHIN_CAPACITY =
      _$universityResearchSupervisionCapacityViewDtoStateEnum_WITHIN_CAPACITY;
  @BuiltValueEnumConst(wireName: r'AT_CAPACITY')
  static const UniversityResearchSupervisionCapacityViewDtoStateEnum
  AT_CAPACITY =
      _$universityResearchSupervisionCapacityViewDtoStateEnum_AT_CAPACITY;

  static Serializer<UniversityResearchSupervisionCapacityViewDtoStateEnum>
  get serializer =>
      _$universityResearchSupervisionCapacityViewDtoStateEnumSerializer;

  const UniversityResearchSupervisionCapacityViewDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchSupervisionCapacityViewDtoStateEnum>
  get values => _$universityResearchSupervisionCapacityViewDtoStateEnumValues;
  static UniversityResearchSupervisionCapacityViewDtoStateEnum valueOf(
    String name,
  ) => _$universityResearchSupervisionCapacityViewDtoStateEnumValueOf(name);
}
