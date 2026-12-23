//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_version_view.g.dart';

/// EntryProcedureVersionView
///
/// Properties:
/// * [id]
/// * [version]
/// * [requiredFields]
/// * [retentionClass]
/// * [dayBoundaryMinutes]
/// * [createdAt]
@BuiltValue()
abstract class EntryProcedureVersionView
    implements
        Built<EntryProcedureVersionView, EntryProcedureVersionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<String> get requiredFields;

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'day_boundary_minutes')
  num get dayBoundaryMinutes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EntryProcedureVersionView._();

  factory EntryProcedureVersionView(
          [void updates(EntryProcedureVersionViewBuilder b)]) =
      _$EntryProcedureVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureVersionView> get serializer =>
      _$EntryProcedureVersionViewSerializer();
}

class _$EntryProcedureVersionViewSerializer
    implements PrimitiveSerializer<EntryProcedureVersionView> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureVersionView,
    _$EntryProcedureVersionView
  ];

  @override
  final String wireName = r'EntryProcedureVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EntryProcedureVersionView object, {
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
    required EntryProcedureVersionViewBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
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
  EntryProcedureVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureVersionViewBuilder();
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
