//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_finding_dto.g.dart';

/// CreateEmploymentFindingDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same finding
/// * [outcome]
/// * [evidenceVersionRef] - Reference to the specific evidence version relied on (no evidence text)
/// * [noticeRef] - Reference to the notice given to the employee before the finding
/// * [complaintId] - Complaint case this finding concerns
/// * [supersedesFindingId] - Earlier finding for the same staff member that this correction supersedes
@BuiltValue()
abstract class CreateEmploymentFindingDto
    implements
        Built<CreateEmploymentFindingDto, CreateEmploymentFindingDtoBuilder> {
  /// Client-generated intent id; a replay returns the same finding
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  CreateEmploymentFindingDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  not_upheld,  };

  /// Reference to the specific evidence version relied on (no evidence text)
  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  /// Reference to the notice given to the employee before the finding
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  /// Complaint case this finding concerns
  @BuiltValueField(wireName: r'complaint_id')
  String? get complaintId;

  /// Earlier finding for the same staff member that this correction supersedes
  @BuiltValueField(wireName: r'supersedes_finding_id')
  String? get supersedesFindingId;

  CreateEmploymentFindingDto._();

  factory CreateEmploymentFindingDto([
    void updates(CreateEmploymentFindingDtoBuilder b),
  ]) = _$CreateEmploymentFindingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentFindingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentFindingDto> get serializer =>
      _$CreateEmploymentFindingDtoSerializer();
}

class _$CreateEmploymentFindingDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentFindingDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentFindingDto,
    _$CreateEmploymentFindingDto,
  ];

  @override
  final String wireName = r'CreateEmploymentFindingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentFindingDto object, {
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
      specifiedType: const FullType(CreateEmploymentFindingDtoOutcomeEnum),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    if (object.complaintId != null) {
      yield r'complaint_id';
      yield serializers.serialize(
        object.complaintId,
        specifiedType: const FullType(String),
      );
    }
    if (object.supersedesFindingId != null) {
      yield r'supersedes_finding_id';
      yield serializers.serialize(
        object.supersedesFindingId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentFindingDto object, {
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
    required CreateEmploymentFindingDtoBuilder result,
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
                      CreateEmploymentFindingDtoOutcomeEnum,
                    ),
                  )
                  as CreateEmploymentFindingDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'complaint_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaintId = valueDes;
          break;
        case r'supersedes_finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesFindingId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentFindingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentFindingDtoBuilder();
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

class CreateEmploymentFindingDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const CreateEmploymentFindingDtoOutcomeEnum upheld =
      _$createEmploymentFindingDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'not_upheld')
  static const CreateEmploymentFindingDtoOutcomeEnum notUpheld =
      _$createEmploymentFindingDtoOutcomeEnum_notUpheld;

  static Serializer<CreateEmploymentFindingDtoOutcomeEnum> get serializer =>
      _$createEmploymentFindingDtoOutcomeEnumSerializer;

  const CreateEmploymentFindingDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<CreateEmploymentFindingDtoOutcomeEnum> get values =>
      _$createEmploymentFindingDtoOutcomeEnumValues;
  static CreateEmploymentFindingDtoOutcomeEnum valueOf(String name) =>
      _$createEmploymentFindingDtoOutcomeEnumValueOf(name);
}
