//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_workspace_decision_dto.g.dart';

/// EmploymentCaseWorkspaceDecisionDto
///
/// Properties:
/// * [id]
/// * [decisionKind]
/// * [effectiveAt]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentCaseWorkspaceDecisionDto
    implements
        Built<
          EmploymentCaseWorkspaceDecisionDto,
          EmploymentCaseWorkspaceDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision_kind')
  String get decisionKind;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentCaseWorkspaceDecisionDto._();

  factory EmploymentCaseWorkspaceDecisionDto([
    void updates(EmploymentCaseWorkspaceDecisionDtoBuilder b),
  ]) = _$EmploymentCaseWorkspaceDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseWorkspaceDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseWorkspaceDecisionDto> get serializer =>
      _$EmploymentCaseWorkspaceDecisionDtoSerializer();
}

class _$EmploymentCaseWorkspaceDecisionDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseWorkspaceDecisionDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseWorkspaceDecisionDto,
    _$EmploymentCaseWorkspaceDecisionDto,
  ];

  @override
  final String wireName = r'EmploymentCaseWorkspaceDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseWorkspaceDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'decision_kind';
    yield serializers.serialize(
      object.decisionKind,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseWorkspaceDecisionDto object, {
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
    required EmploymentCaseWorkspaceDecisionDtoBuilder result,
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
        case r'decision_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionKind = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseWorkspaceDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseWorkspaceDecisionDtoBuilder();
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
