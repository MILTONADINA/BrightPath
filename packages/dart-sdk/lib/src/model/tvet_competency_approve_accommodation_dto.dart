//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_approve_accommodation_dto.g.dart';

/// TvetCompetencyApproveAccommodationDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [studentId]
/// * [unitVersionId]
/// * [ruleVersionId]
/// * [accommodationKey]
/// * [approvalReference]
/// * [withdrawn]
/// * [supersedes]
@BuiltValue()
abstract class TvetCompetencyApproveAccommodationDto
    implements
        Built<
          TvetCompetencyApproveAccommodationDto,
          TvetCompetencyApproveAccommodationDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'accommodation_key')
  String get accommodationKey;

  @BuiltValueField(wireName: r'approval_reference')
  String get approvalReference;

  @BuiltValueField(wireName: r'withdrawn')
  bool get withdrawn;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  TvetCompetencyApproveAccommodationDto._();

  factory TvetCompetencyApproveAccommodationDto([
    void updates(TvetCompetencyApproveAccommodationDtoBuilder b),
  ]) = _$TvetCompetencyApproveAccommodationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyApproveAccommodationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyApproveAccommodationDto> get serializer =>
      _$TvetCompetencyApproveAccommodationDtoSerializer();
}

class _$TvetCompetencyApproveAccommodationDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyApproveAccommodationDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyApproveAccommodationDto,
    _$TvetCompetencyApproveAccommodationDto,
  ];

  @override
  final String wireName = r'TvetCompetencyApproveAccommodationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyApproveAccommodationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'accommodation_key';
    yield serializers.serialize(
      object.accommodationKey,
      specifiedType: const FullType(String),
    );
    yield r'approval_reference';
    yield serializers.serialize(
      object.approvalReference,
      specifiedType: const FullType(String),
    );
    yield r'withdrawn';
    yield serializers.serialize(
      object.withdrawn,
      specifiedType: const FullType(bool),
    );
    if (object.supersedes != null) {
      yield r'supersedes';
      yield serializers.serialize(
        object.supersedes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyApproveAccommodationDto object, {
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
    required TvetCompetencyApproveAccommodationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
          break;
        case r'rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'accommodation_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationKey = valueDes;
          break;
        case r'approval_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalReference = valueDes;
          break;
        case r'withdrawn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.withdrawn = valueDes;
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyApproveAccommodationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyApproveAccommodationDtoBuilder();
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
