//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_policy_draft_view.g.dart';

/// RetentionPolicyDraftView
///
/// Properties:
/// * [id]
/// * [recordKind]
/// * [retentionClass]
/// * [periodDays]
/// * [baseVersion]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
/// * [published]
@BuiltValue()
abstract class RetentionPolicyDraftView
    implements
        Built<RetentionPolicyDraftView, RetentionPolicyDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'record_kind')
  String get recordKind;

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'period_days')
  num get periodDays;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'published')
  bool? get published;

  RetentionPolicyDraftView._();

  factory RetentionPolicyDraftView(
          [void updates(RetentionPolicyDraftViewBuilder b)]) =
      _$RetentionPolicyDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionPolicyDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionPolicyDraftView> get serializer =>
      _$RetentionPolicyDraftViewSerializer();
}

class _$RetentionPolicyDraftViewSerializer
    implements PrimitiveSerializer<RetentionPolicyDraftView> {
  @override
  final Iterable<Type> types = const [
    RetentionPolicyDraftView,
    _$RetentionPolicyDraftView
  ];

  @override
  final String wireName = r'RetentionPolicyDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionPolicyDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'record_kind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType: const FullType(String),
    );
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'period_days';
    yield serializers.serialize(
      object.periodDays,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.published != null) {
      yield r'published';
      yield serializers.serialize(
        object.published,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionPolicyDraftView object, {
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
    required RetentionPolicyDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'record_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordKind = valueDes;
          break;
        case r'retention_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionClass = valueDes;
          break;
        case r'period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.periodDays = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'published':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  RetentionPolicyDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionPolicyDraftViewBuilder();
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
