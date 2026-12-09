//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_discussion_moderation_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_contribution_view_dto.g.dart';

/// LmsDiscussionContributionViewDto
///
/// Properties:
/// * [id]
/// * [parentId]
/// * [authorId]
/// * [createdAt]
/// * [version]
/// * [body] - null when the server withholds the bytes.
/// * [state]
/// * [pinned]
/// * [endorsedVersion]
/// * [moderation] - Only for the contribution’s author or a moderation.read holder; never reasons or safeguarding detail.
/// * [participantVersion] - Author’s participant version (block base); only for a block holder or the author.
@BuiltValue()
abstract class LmsDiscussionContributionViewDto
    implements
        Built<
          LmsDiscussionContributionViewDto,
          LmsDiscussionContributionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'parent_id')
  String? get parentId;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// null when the server withholds the bytes.
  @BuiltValueField(wireName: r'body')
  String? get body;

  @BuiltValueField(wireName: r'state')
  LmsDiscussionContributionViewDtoStateEnum get state;
  // enum stateEnum {  visible,  quarantined,  withheld,  };

  @BuiltValueField(wireName: r'pinned')
  bool get pinned;

  @BuiltValueField(wireName: r'endorsed_version')
  num? get endorsedVersion;

  /// Only for the contribution’s author or a moderation.read holder; never reasons or safeguarding detail.
  @BuiltValueField(wireName: r'moderation')
  LmsDiscussionModerationSummaryDto? get moderation;

  /// Author’s participant version (block base); only for a block holder or the author.
  @BuiltValueField(wireName: r'participant_version')
  num? get participantVersion;

  LmsDiscussionContributionViewDto._();

  factory LmsDiscussionContributionViewDto([
    void updates(LmsDiscussionContributionViewDtoBuilder b),
  ]) = _$LmsDiscussionContributionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionContributionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionContributionViewDto> get serializer =>
      _$LmsDiscussionContributionViewDtoSerializer();
}

class _$LmsDiscussionContributionViewDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionContributionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionContributionViewDto,
    _$LmsDiscussionContributionViewDto,
  ];

  @override
  final String wireName = r'LmsDiscussionContributionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionContributionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'parent_id';
    yield object.parentId == null
        ? null
        : serializers.serialize(
            object.parentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'body';
    yield object.body == null
        ? null
        : serializers.serialize(
            object.body,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsDiscussionContributionViewDtoStateEnum),
    );
    yield r'pinned';
    yield serializers.serialize(
      object.pinned,
      specifiedType: const FullType(bool),
    );
    yield r'endorsed_version';
    yield object.endorsedVersion == null
        ? null
        : serializers.serialize(
            object.endorsedVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'moderation';
    yield object.moderation == null
        ? null
        : serializers.serialize(
            object.moderation,
            specifiedType: const FullType.nullable(
              LmsDiscussionModerationSummaryDto,
            ),
          );
    yield r'participant_version';
    yield object.participantVersion == null
        ? null
        : serializers.serialize(
            object.participantVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionContributionViewDto object, {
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
    required LmsDiscussionContributionViewDtoBuilder result,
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
        case r'parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentId = valueDes;
          break;
        case r'author_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorId = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.body = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsDiscussionContributionViewDtoStateEnum,
                    ),
                  )
                  as LmsDiscussionContributionViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'pinned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.pinned = valueDes;
          break;
        case r'endorsed_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.endorsedVersion = valueDes;
          break;
        case r'moderation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsDiscussionModerationSummaryDto,
                    ),
                  )
                  as LmsDiscussionModerationSummaryDto?;
          if (valueDes == null) continue;
          result.moderation.replace(valueDes);
          break;
        case r'participant_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.participantVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionContributionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionContributionViewDtoBuilder();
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

class LmsDiscussionContributionViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'visible')
  static const LmsDiscussionContributionViewDtoStateEnum visible =
      _$lmsDiscussionContributionViewDtoStateEnum_visible;
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const LmsDiscussionContributionViewDtoStateEnum quarantined =
      _$lmsDiscussionContributionViewDtoStateEnum_quarantined;
  @BuiltValueEnumConst(wireName: r'withheld')
  static const LmsDiscussionContributionViewDtoStateEnum withheld =
      _$lmsDiscussionContributionViewDtoStateEnum_withheld;

  static Serializer<LmsDiscussionContributionViewDtoStateEnum> get serializer =>
      _$lmsDiscussionContributionViewDtoStateEnumSerializer;

  const LmsDiscussionContributionViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsDiscussionContributionViewDtoStateEnum> get values =>
      _$lmsDiscussionContributionViewDtoStateEnumValues;
  static LmsDiscussionContributionViewDtoStateEnum valueOf(String name) =>
      _$lmsDiscussionContributionViewDtoStateEnumValueOf(name);
}
