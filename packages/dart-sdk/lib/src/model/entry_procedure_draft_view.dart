//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_draft_view.g.dart';

/// EntryProcedureDraftView
///
/// Properties:
/// * [id]
/// * [requiredFields]
/// * [retentionClass]
/// * [dayBoundaryMinutes]
/// * [baseVersion]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
/// * [published]
@BuiltValue()
abstract class EntryProcedureDraftView
    implements Built<EntryProcedureDraftView, EntryProcedureDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<String> get requiredFields;

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'day_boundary_minutes')
  num get dayBoundaryMinutes;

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

  EntryProcedureDraftView._();

  factory EntryProcedureDraftView(
          [void updates(EntryProcedureDraftViewBuilder b)]) =
      _$EntryProcedureDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureDraftView> get serializer =>
      _$EntryProcedureDraftViewSerializer();
}

class _$EntryProcedureDraftViewSerializer
    implements PrimitiveSerializer<EntryProcedureDraftView> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureDraftView,
    _$EntryProcedureDraftView
  ];

  @override
  final String wireName = r'EntryProcedureDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'required_fields';
    yield serializers.serialize(
      object.requiredFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'day_boundary_minutes';
    yield serializers.serialize(
      object.dayBoundaryMinutes,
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
    EntryProcedureDraftView object, {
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
    required EntryProcedureDraftViewBuilder result,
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
        case r'required_fields':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredFields.replace(valueDes);
          break;
        case r'retention_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionClass = valueDes;
          break;
        case r'day_boundary_minutes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.dayBoundaryMinutes = valueDes;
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
  EntryProcedureDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureDraftViewBuilder();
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
