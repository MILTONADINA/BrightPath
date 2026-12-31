//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_view.g.dart';

/// WorkOrderTypeView
///
/// Properties:
/// * [id]
/// * [typeCode]
/// * [version]
/// * [requiredEvidenceKinds]
/// * [createdAt]
@BuiltValue()
abstract class WorkOrderTypeView
    implements Built<WorkOrderTypeView, WorkOrderTypeViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'required_evidence_kinds')
  BuiltList<String> get requiredEvidenceKinds;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  WorkOrderTypeView._();

  factory WorkOrderTypeView([void updates(WorkOrderTypeViewBuilder b)]) =
      _$WorkOrderTypeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypeView> get serializer =>
      _$WorkOrderTypeViewSerializer();
}

class _$WorkOrderTypeViewSerializer
    implements PrimitiveSerializer<WorkOrderTypeView> {
  @override
  final Iterable<Type> types = const [WorkOrderTypeView, _$WorkOrderTypeView];

  @override
  final String wireName = r'WorkOrderTypeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypeView object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'required_evidence_kinds';
    yield serializers.serialize(
      object.requiredEvidenceKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    WorkOrderTypeView object, {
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
    required WorkOrderTypeViewBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'required_evidence_kinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredEvidenceKinds.replace(valueDes);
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
  WorkOrderTypeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypeViewBuilder();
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
