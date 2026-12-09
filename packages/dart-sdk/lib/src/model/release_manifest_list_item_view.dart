//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/release_manifest_history_entry_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_manifest_list_item_view.g.dart';

/// ReleaseManifestListItemView
///
/// Properties:
/// * [id]
/// * [environment]
/// * [sequence]
/// * [manifestDigest]
/// * [predecessorDigest]
/// * [cohortKey]
/// * [profileKey]
/// * [profileVersion]
/// * [state]
/// * [createdAt]
/// * [stateChangedAt]
/// * [transitions]
@BuiltValue()
abstract class ReleaseManifestListItemView
    implements
        Built<ReleaseManifestListItemView, ReleaseManifestListItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'sequence')
  int get sequence;

  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  @BuiltValueField(wireName: r'predecessor_digest')
  String? get predecessorDigest;

  @BuiltValueField(wireName: r'cohort_key')
  String get cohortKey;

  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'profile_version')
  int get profileVersion;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'state_changed_at')
  DateTime get stateChangedAt;

  @BuiltValueField(wireName: r'transitions')
  BuiltList<ReleaseManifestHistoryEntryView> get transitions;

  ReleaseManifestListItemView._();

  factory ReleaseManifestListItemView([
    void updates(ReleaseManifestListItemViewBuilder b),
  ]) = _$ReleaseManifestListItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseManifestListItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseManifestListItemView> get serializer =>
      _$ReleaseManifestListItemViewSerializer();
}

class _$ReleaseManifestListItemViewSerializer
    implements PrimitiveSerializer<ReleaseManifestListItemView> {
  @override
  final Iterable<Type> types = const [
    ReleaseManifestListItemView,
    _$ReleaseManifestListItemView,
  ];

  @override
  final String wireName = r'ReleaseManifestListItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseManifestListItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(int),
    );
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'predecessor_digest';
    yield object.predecessorDigest == null
        ? null
        : serializers.serialize(
            object.predecessorDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cohort_key';
    yield serializers.serialize(
      object.cohortKey,
      specifiedType: const FullType(String),
    );
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'state_changed_at';
    yield serializers.serialize(
      object.stateChangedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'transitions';
    yield serializers.serialize(
      object.transitions,
      specifiedType: const FullType(BuiltList, [
        FullType(ReleaseManifestHistoryEntryView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseManifestListItemView object, {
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
    required ReleaseManifestListItemViewBuilder result,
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
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.sequence = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
          break;
        case r'predecessor_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.predecessorDigest = valueDes;
          break;
        case r'cohort_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortKey = valueDes;
          break;
        case r'profile_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileKey = valueDes;
          break;
        case r'profile_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.profileVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'state_changed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.stateChangedAt = valueDes;
          break;
        case r'transitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ReleaseManifestHistoryEntryView),
                    ]),
                  )
                  as BuiltList<ReleaseManifestHistoryEntryView>;
          result.transitions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseManifestListItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseManifestListItemViewBuilder();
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
