//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_supervision_conflict_flags_dto.g.dart';

/// UniversityResearchSupervisionConflictFlagsDto
///
/// Properties:
/// * [declaredWithStudent] - True when the supervisor declared a conflict with this project student. No protected detail is disclosed.
@BuiltValue()
abstract class UniversityResearchSupervisionConflictFlagsDto
    implements
        Built<
          UniversityResearchSupervisionConflictFlagsDto,
          UniversityResearchSupervisionConflictFlagsDtoBuilder
        > {
  /// True when the supervisor declared a conflict with this project student. No protected detail is disclosed.
  @BuiltValueField(wireName: r'declared_with_student')
  bool get declaredWithStudent;

  UniversityResearchSupervisionConflictFlagsDto._();

  factory UniversityResearchSupervisionConflictFlagsDto([
    void updates(UniversityResearchSupervisionConflictFlagsDtoBuilder b),
  ]) = _$UniversityResearchSupervisionConflictFlagsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchSupervisionConflictFlagsDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchSupervisionConflictFlagsDto>
  get serializer => _$UniversityResearchSupervisionConflictFlagsDtoSerializer();
}

class _$UniversityResearchSupervisionConflictFlagsDtoSerializer
    implements
        PrimitiveSerializer<UniversityResearchSupervisionConflictFlagsDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchSupervisionConflictFlagsDto,
    _$UniversityResearchSupervisionConflictFlagsDto,
  ];

  @override
  final String wireName = r'UniversityResearchSupervisionConflictFlagsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchSupervisionConflictFlagsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'declared_with_student';
    yield serializers.serialize(
      object.declaredWithStudent,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchSupervisionConflictFlagsDto object, {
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
    required UniversityResearchSupervisionConflictFlagsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'declared_with_student':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.declaredWithStudent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchSupervisionConflictFlagsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchSupervisionConflictFlagsDtoBuilder();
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
