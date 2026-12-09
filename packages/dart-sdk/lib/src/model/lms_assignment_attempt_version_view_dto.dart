//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_attempt_version_view_dto.g.dart';

/// LmsAssignmentAttemptVersionViewDto
///
/// Properties:
/// * [id]
/// * [attemptId]
/// * [versionNo]
/// * [state]
/// * [payloadType]
/// * [textContent]
/// * [linkUrl]
/// * [fileId]
/// * [reason]
/// * [createdAt]
@BuiltValue()
abstract class LmsAssignmentAttemptVersionViewDto
    implements
        Built<
          LmsAssignmentAttemptVersionViewDto,
          LmsAssignmentAttemptVersionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentAttemptVersionViewDtoStateEnum get state;
  // enum stateEnum {  draft,  submitted,  withdrawn,  superseded,  corrected,  };

  @BuiltValueField(wireName: r'payload_type')
  LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum? get payloadType;
  // enum payloadTypeEnum {  file,  text,  link,  };

  @BuiltValueField(wireName: r'text_content')
  String? get textContent;

  @BuiltValueField(wireName: r'link_url')
  String? get linkUrl;

  @BuiltValueField(wireName: r'file_id')
  String? get fileId;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsAssignmentAttemptVersionViewDto._();

  factory LmsAssignmentAttemptVersionViewDto([
    void updates(LmsAssignmentAttemptVersionViewDtoBuilder b),
  ]) = _$LmsAssignmentAttemptVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentAttemptVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentAttemptVersionViewDto> get serializer =>
      _$LmsAssignmentAttemptVersionViewDtoSerializer();
}

class _$LmsAssignmentAttemptVersionViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentAttemptVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentAttemptVersionViewDto,
    _$LmsAssignmentAttemptVersionViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentAttemptVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentAttemptVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentAttemptVersionViewDtoStateEnum,
      ),
    );
    yield r'payload_type';
    yield object.payloadType == null
        ? null
        : serializers.serialize(
            object.payloadType,
            specifiedType: const FullType.nullable(
              LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum,
            ),
          );
    yield r'text_content';
    yield object.textContent == null
        ? null
        : serializers.serialize(
            object.textContent,
            specifiedType: const FullType.nullable(String),
          );
    yield r'link_url';
    yield object.linkUrl == null
        ? null
        : serializers.serialize(
            object.linkUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'file_id';
    yield object.fileId == null
        ? null
        : serializers.serialize(
            object.fileId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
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
    LmsAssignmentAttemptVersionViewDto object, {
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
    required LmsAssignmentAttemptVersionViewDtoBuilder result,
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
        case r'attempt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentAttemptVersionViewDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentAttemptVersionViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'payload_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum,
                    ),
                  )
                  as LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum?;
          if (valueDes == null) continue;
          result.payloadType = valueDes;
          break;
        case r'text_content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.textContent = valueDes;
          break;
        case r'link_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.linkUrl = valueDes;
          break;
        case r'file_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fileId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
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
  LmsAssignmentAttemptVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentAttemptVersionViewDtoBuilder();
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

class LmsAssignmentAttemptVersionViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsAssignmentAttemptVersionViewDtoStateEnum draft =
      _$lmsAssignmentAttemptVersionViewDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'submitted')
  static const LmsAssignmentAttemptVersionViewDtoStateEnum submitted =
      _$lmsAssignmentAttemptVersionViewDtoStateEnum_submitted;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsAssignmentAttemptVersionViewDtoStateEnum withdrawn =
      _$lmsAssignmentAttemptVersionViewDtoStateEnum_withdrawn;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsAssignmentAttemptVersionViewDtoStateEnum superseded =
      _$lmsAssignmentAttemptVersionViewDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const LmsAssignmentAttemptVersionViewDtoStateEnum corrected =
      _$lmsAssignmentAttemptVersionViewDtoStateEnum_corrected;

  static Serializer<LmsAssignmentAttemptVersionViewDtoStateEnum>
  get serializer => _$lmsAssignmentAttemptVersionViewDtoStateEnumSerializer;

  const LmsAssignmentAttemptVersionViewDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentAttemptVersionViewDtoStateEnum> get values =>
      _$lmsAssignmentAttemptVersionViewDtoStateEnumValues;
  static LmsAssignmentAttemptVersionViewDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentAttemptVersionViewDtoStateEnumValueOf(name);
}

class LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'file')
  static const LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum file =
      _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnum_file;
  @BuiltValueEnumConst(wireName: r'text')
  static const LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum text =
      _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnum_text;
  @BuiltValueEnumConst(wireName: r'link')
  static const LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum link =
      _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnum_link;

  static Serializer<LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum>
  get serializer =>
      _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnumSerializer;

  const LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum>
  get values => _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnumValues;
  static LmsAssignmentAttemptVersionViewDtoPayloadTypeEnum valueOf(
    String name,
  ) => _$lmsAssignmentAttemptVersionViewDtoPayloadTypeEnumValueOf(name);
}
