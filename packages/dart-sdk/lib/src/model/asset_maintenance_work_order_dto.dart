//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_maintenance_completion_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_work_order_dto.g.dart';

/// AssetMaintenanceWorkOrderDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [status]
/// * [priority]
/// * [workOrderVersion]
/// * [createdAt]
/// * [completedAt]
/// * [completions] - Completion chain, oldest first; corrections supersede, never overwrite
@BuiltValue()
abstract class AssetMaintenanceWorkOrderDto
    implements
        Built<
          AssetMaintenanceWorkOrderDto,
          AssetMaintenanceWorkOrderDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'priority')
  String get priority;

  @BuiltValueField(wireName: r'work_order_version')
  num get workOrderVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'completed_at')
  DateTime? get completedAt;

  /// Completion chain, oldest first; corrections supersede, never overwrite
  @BuiltValueField(wireName: r'completions')
  BuiltList<AssetMaintenanceCompletionDto> get completions;

  AssetMaintenanceWorkOrderDto._();

  factory AssetMaintenanceWorkOrderDto([
    void updates(AssetMaintenanceWorkOrderDtoBuilder b),
  ]) = _$AssetMaintenanceWorkOrderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenanceWorkOrderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenanceWorkOrderDto> get serializer =>
      _$AssetMaintenanceWorkOrderDtoSerializer();
}

class _$AssetMaintenanceWorkOrderDtoSerializer
    implements PrimitiveSerializer<AssetMaintenanceWorkOrderDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenanceWorkOrderDto,
    _$AssetMaintenanceWorkOrderDto,
  ];

  @override
  final String wireName = r'AssetMaintenanceWorkOrderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenanceWorkOrderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'priority';
    yield serializers.serialize(
      object.priority,
      specifiedType: const FullType(String),
    );
    yield r'work_order_version';
    yield serializers.serialize(
      object.workOrderVersion,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'completed_at';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'completions';
    yield serializers.serialize(
      object.completions,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetMaintenanceCompletionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetMaintenanceWorkOrderDto object, {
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
    required AssetMaintenanceWorkOrderDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priority = valueDes;
          break;
        case r'work_order_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.workOrderVersion = valueDes;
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
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        case r'completions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetMaintenanceCompletionDto),
                    ]),
                  )
                  as BuiltList<AssetMaintenanceCompletionDto>;
          result.completions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetMaintenanceWorkOrderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenanceWorkOrderDtoBuilder();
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
