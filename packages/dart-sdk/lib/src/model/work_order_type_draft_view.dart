//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_draft_view.g.dart';

/// WorkOrderTypeDraftView
///
/// Properties:
/// * [id]
/// * [typeCode]
/// * [requiredEvidenceKinds]
/// * [baseVersion]
/// * [revision]
/// * [draftedBy]
/// * [createdAt]
@BuiltValue()
abstract class WorkOrderTypeDraftView
    implements Built<WorkOrderTypeDraftView, WorkOrderTypeDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'required_evidence_kinds')
  BuiltList<String> get requiredEvidenceKinds;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  WorkOrderTypeDraftView._();

  factory WorkOrderTypeDraftView(
          [void updates(WorkOrderTypeDraftViewBuilder b)]) =
      _$WorkOrderTypeDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypeDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypeDraftView> get serializer =>
      _$WorkOrderTypeDraftViewSerializer();
}

class _$WorkOrderTypeDraftViewSerializer
    implements PrimitiveSerializer<WorkOrderTypeDraftView> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypeDraftView,
    _$WorkOrderTypeDraftView
  ];

  @override
  final String wireName = r'WorkOrderTypeDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypeDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type_code';
    yield serializers.serialize(
      object.typeCode,
      specifiedType: const FullType(String),
    );
    yield r'required_evidence_kinds';
    yield serializers.serialize(
      object.requiredEvidenceKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypeDraftView object, {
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
    required WorkOrderTypeDraftViewBuilder result,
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
        case r'type_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.typeCode = valueDes;
          break;
        case r'required_evidence_kinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredEvidenceKinds.replace(valueDes);
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.revision = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkOrderTypeDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypeDraftViewBuilder();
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
