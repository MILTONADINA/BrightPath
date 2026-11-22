//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_mobile_api/src/model/commit_mark_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commit_configured_session_dto.g.dart';

/// CommitConfiguredSessionDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same commit
/// * [baseRosterVersion] - roster_version the marks were taken against
/// * [policyVersionId] - policy_version_id the session was opened against
/// * [marks]
@BuiltValue()
abstract class CommitConfiguredSessionDto
    implements
        Built<CommitConfiguredSessionDto, CommitConfiguredSessionDtoBuilder> {
  /// Client intent; a replay returns the same commit
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// roster_version the marks were taken against
  @BuiltValueField(wireName: r'base_roster_version')
  num get baseRosterVersion;

  /// policy_version_id the session was opened against
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'marks')
  BuiltList<CommitMarkDto> get marks;

  CommitConfiguredSessionDto._();

  factory CommitConfiguredSessionDto(
          [void updates(CommitConfiguredSessionDtoBuilder b)]) =
      _$CommitConfiguredSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommitConfiguredSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommitConfiguredSessionDto> get serializer =>
      _$CommitConfiguredSessionDtoSerializer();
}

class _$CommitConfiguredSessionDtoSerializer
    implements PrimitiveSerializer<CommitConfiguredSessionDto> {
  @override
  final Iterable<Type> types = const [
    CommitConfiguredSessionDto,
    _$CommitConfiguredSessionDto
  ];

  @override
  final String wireName = r'CommitConfiguredSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommitConfiguredSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    yield r'marks';
    yield serializers.serialize(
      object.marks,
      specifiedType: const FullType(BuiltList, [FullType(CommitMarkDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommitConfiguredSessionDto object, {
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
    required CommitConfiguredSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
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
        case r'marks':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(CommitMarkDto)]),
          ) as BuiltList<CommitMarkDto>;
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
  CommitConfiguredSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommitConfiguredSessionDtoBuilder();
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
