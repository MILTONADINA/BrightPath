//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_workspace_investigation_dto.g.dart';

/// EmploymentCaseWorkspaceInvestigationDto
///
/// Properties:
/// * [id]
/// * [subjectStaffId]
/// * [investigatorStaffId]
/// * [openedAt]
@BuiltValue()
abstract class EmploymentCaseWorkspaceInvestigationDto
    implements
        Built<
          EmploymentCaseWorkspaceInvestigationDto,
          EmploymentCaseWorkspaceInvestigationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subject_staff_id')
  String get subjectStaffId;

  @BuiltValueField(wireName: r'investigator_staff_id')
  String get investigatorStaffId;

  @BuiltValueField(wireName: r'opened_at')
  DateTime get openedAt;

  EmploymentCaseWorkspaceInvestigationDto._();

  factory EmploymentCaseWorkspaceInvestigationDto([
    void updates(EmploymentCaseWorkspaceInvestigationDtoBuilder b),
  ]) = _$EmploymentCaseWorkspaceInvestigationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseWorkspaceInvestigationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseWorkspaceInvestigationDto> get serializer =>
      _$EmploymentCaseWorkspaceInvestigationDtoSerializer();
}

class _$EmploymentCaseWorkspaceInvestigationDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseWorkspaceInvestigationDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseWorkspaceInvestigationDto,
    _$EmploymentCaseWorkspaceInvestigationDto,
  ];

  @override
  final String wireName = r'EmploymentCaseWorkspaceInvestigationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseWorkspaceInvestigationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subject_staff_id';
    yield serializers.serialize(
      object.subjectStaffId,
      specifiedType: const FullType(String),
    );
    yield r'investigator_staff_id';
    yield serializers.serialize(
      object.investigatorStaffId,
      specifiedType: const FullType(String),
    );
    yield r'opened_at';
    yield serializers.serialize(
      object.openedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseWorkspaceInvestigationDto object, {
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
    required EmploymentCaseWorkspaceInvestigationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'subject_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectStaffId = valueDes;
          break;
        case r'investigator_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigatorStaffId = valueDes;
          break;
        case r'opened_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.openedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseWorkspaceInvestigationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseWorkspaceInvestigationDtoBuilder();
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
