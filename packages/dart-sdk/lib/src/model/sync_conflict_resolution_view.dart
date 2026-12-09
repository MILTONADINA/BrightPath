//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_conflict_resolution_view.g.dart';

/// SyncConflictResolutionView
///
/// Properties:
/// * [conflictVersion]
/// * [conflictId]
/// * [resolutionVersion]
/// * [nextResolutionVersion]
/// * [action]
/// * [resolverId]
/// * [intentId]
/// * [authoredVersion]
/// * [serverVersion]
/// * [resolvedAt]
/// * [published] - A resolution never publishes a grade
@BuiltValue()
abstract class SyncConflictResolutionView
    implements
        Built<SyncConflictResolutionView, SyncConflictResolutionViewBuilder> {
  @BuiltValueField(wireName: r'conflict_version')
  SyncConflictResolutionViewConflictVersionEnum get conflictVersion;
  // enum conflictVersionEnum {  FR-021.v1,  };

  @BuiltValueField(wireName: r'conflict_id')
  String get conflictId;

  @BuiltValueField(wireName: r'resolution_version')
  int get resolutionVersion;

  @BuiltValueField(wireName: r'next_resolution_version')
  int get nextResolutionVersion;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'resolver_id')
  String get resolverId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'authored_version')
  BuiltMap<String, JsonObject?> get authoredVersion;

  @BuiltValueField(wireName: r'server_version')
  BuiltMap<String, JsonObject?>? get serverVersion;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime get resolvedAt;

  /// A resolution never publishes a grade
  @BuiltValueField(wireName: r'published')
  bool get published;

  SyncConflictResolutionView._();

  factory SyncConflictResolutionView([
    void updates(SyncConflictResolutionViewBuilder b),
  ]) = _$SyncConflictResolutionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncConflictResolutionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncConflictResolutionView> get serializer =>
      _$SyncConflictResolutionViewSerializer();
}

class _$SyncConflictResolutionViewSerializer
    implements PrimitiveSerializer<SyncConflictResolutionView> {
  @override
  final Iterable<Type> types = const [
    SyncConflictResolutionView,
    _$SyncConflictResolutionView,
  ];

  @override
  final String wireName = r'SyncConflictResolutionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncConflictResolutionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'conflict_version';
    yield serializers.serialize(
      object.conflictVersion,
      specifiedType: const FullType(
        SyncConflictResolutionViewConflictVersionEnum,
      ),
    );
    yield r'conflict_id';
    yield serializers.serialize(
      object.conflictId,
      specifiedType: const FullType(String),
    );
    yield r'resolution_version';
    yield serializers.serialize(
      object.resolutionVersion,
      specifiedType: const FullType(int),
    );
    yield r'next_resolution_version';
    yield serializers.serialize(
      object.nextResolutionVersion,
      specifiedType: const FullType(int),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'resolver_id';
    yield serializers.serialize(
      object.resolverId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'authored_version';
    yield serializers.serialize(
      object.authoredVersion,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'server_version';
    yield object.serverVersion == null
        ? null
        : serializers.serialize(
            object.serverVersion,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'resolved_at';
    yield serializers.serialize(
      object.resolvedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncConflictResolutionView object, {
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
    required SyncConflictResolutionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'conflict_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncConflictResolutionViewConflictVersionEnum,
                    ),
                  )
                  as SyncConflictResolutionViewConflictVersionEnum;
          result.conflictVersion = valueDes;
          break;
        case r'conflict_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictId = valueDes;
          break;
        case r'resolution_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resolutionVersion = valueDes;
          break;
        case r'next_resolution_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.nextResolutionVersion = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'resolver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolverId = valueDes;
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
        case r'authored_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.authoredVersion.replace(valueDes);
          break;
        case r'server_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.serverVersion.replace(valueDes);
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.resolvedAt = valueDes;
          break;
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.published = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncConflictResolutionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncConflictResolutionViewBuilder();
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

class SyncConflictResolutionViewConflictVersionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FR-021.v1')
  static const SyncConflictResolutionViewConflictVersionEnum fR021PeriodV1 =
      _$syncConflictResolutionViewConflictVersionEnum_fR021PeriodV1;

  static Serializer<SyncConflictResolutionViewConflictVersionEnum>
  get serializer => _$syncConflictResolutionViewConflictVersionEnumSerializer;

  const SyncConflictResolutionViewConflictVersionEnum._(String name)
    : super(name);

  static BuiltSet<SyncConflictResolutionViewConflictVersionEnum> get values =>
      _$syncConflictResolutionViewConflictVersionEnumValues;
  static SyncConflictResolutionViewConflictVersionEnum valueOf(String name) =>
      _$syncConflictResolutionViewConflictVersionEnumValueOf(name);
}
