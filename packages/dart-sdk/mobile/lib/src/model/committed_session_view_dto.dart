//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:brightpath_mobile_api/src/model/committed_mark_version_page_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_mobile_api/src/model/committed_actor_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'committed_session_view_dto.g.dart';

/// CommittedSessionViewDto
///
/// Properties:
/// * [pagination]
/// * [commitId]
/// * [sessionId]
/// * [intentId]
/// * [effectId]
/// * [baseRosterVersion]
/// * [policyVersionId]
/// * [entryCount]
/// * [status]
/// * [committedAt]
/// * [committedBy]
/// * [marks]
@BuiltValue()
abstract class CommittedSessionViewDto
    implements Built<CommittedSessionViewDto, CommittedSessionViewDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CommittedSessionViewDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'commit_id')
  String get commitId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'base_roster_version')
  num get baseRosterVersion;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'entry_count')
  num get entryCount;

  @BuiltValueField(wireName: r'status')
  CommittedSessionViewDtoStatusEnum get status;
  // enum statusEnum {  committed,  };

  @BuiltValueField(wireName: r'committed_at')
  DateTime get committedAt;

  @BuiltValueField(wireName: r'committed_by')
  CommittedActorDto get committedBy;

  @BuiltValueField(wireName: r'marks')
  CommittedMarkVersionPageDto get marks;

  CommittedSessionViewDto._();

  factory CommittedSessionViewDto(
          [void updates(CommittedSessionViewDtoBuilder b)]) =
      _$CommittedSessionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommittedSessionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommittedSessionViewDto> get serializer =>
      _$CommittedSessionViewDtoSerializer();
}

class _$CommittedSessionViewDtoSerializer
    implements PrimitiveSerializer<CommittedSessionViewDto> {
  @override
  final Iterable<Type> types = const [
    CommittedSessionViewDto,
    _$CommittedSessionViewDto
  ];

  @override
  final String wireName = r'CommittedSessionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommittedSessionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CommittedSessionViewDtoPaginationEnum),
    );
    yield r'commit_id';
    yield serializers.serialize(
      object.commitId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'base_roster_version';
    yield serializers.serialize(
      object.baseRosterVersion,
      specifiedType: const FullType(num),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'entry_count';
    yield serializers.serialize(
      object.entryCount,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CommittedSessionViewDtoStatusEnum),
    );
    yield r'committed_at';
    yield serializers.serialize(
      object.committedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'committed_by';
    yield serializers.serialize(
      object.committedBy,
      specifiedType: const FullType(CommittedActorDto),
    );
    yield r'marks';
    yield serializers.serialize(
      object.marks,
      specifiedType: const FullType(CommittedMarkVersionPageDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommittedSessionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommittedSessionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommittedSessionViewDtoPaginationEnum),
          ) as CommittedSessionViewDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'commit_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.commitId = valueDes;
          break;
        case r'session_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sessionId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effect_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectId = valueDes;
          break;
        case r'base_roster_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseRosterVersion = valueDes;
          break;
        case r'policy_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionId = valueDes;
          break;
        case r'entry_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.entryCount = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommittedSessionViewDtoStatusEnum),
          ) as CommittedSessionViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'committed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.committedAt = valueDes;
          break;
        case r'committed_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommittedActorDto),
          ) as CommittedActorDto;
          result.committedBy.replace(valueDes);
          break;
        case r'marks':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommittedMarkVersionPageDto),
          ) as CommittedMarkVersionPageDto;
          result.marks.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommittedSessionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommittedSessionViewDtoBuilder();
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

class CommittedSessionViewDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommittedSessionViewDtoPaginationEnum LIVE_KEYSET =
      _$committedSessionViewDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommittedSessionViewDtoPaginationEnum> get serializer =>
      _$committedSessionViewDtoPaginationEnumSerializer;

  const CommittedSessionViewDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommittedSessionViewDtoPaginationEnum> get values =>
      _$committedSessionViewDtoPaginationEnumValues;
  static CommittedSessionViewDtoPaginationEnum valueOf(String name) =>
      _$committedSessionViewDtoPaginationEnumValueOf(name);
}

class CommittedSessionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'committed')
  static const CommittedSessionViewDtoStatusEnum committed =
      _$committedSessionViewDtoStatusEnum_committed;

  static Serializer<CommittedSessionViewDtoStatusEnum> get serializer =>
      _$committedSessionViewDtoStatusEnumSerializer;

  const CommittedSessionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CommittedSessionViewDtoStatusEnum> get values =>
      _$committedSessionViewDtoStatusEnumValues;
  static CommittedSessionViewDtoStatusEnum valueOf(String name) =>
      _$committedSessionViewDtoStatusEnumValueOf(name);
}
