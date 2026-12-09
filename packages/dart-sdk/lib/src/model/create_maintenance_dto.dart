//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_maintenance_dto.g.dart';

/// CreateMaintenanceDto
///
/// Properties:
/// * [equipmentId] - Equipment ID
/// * [type] - Maintenance type
/// * [scheduledDate] - Scheduled date
/// * [description] - Description of maintenance needed
/// * [status] - Status
/// * [performedBy] - Performed by / technician name
/// * [cost] - Exact decimal maintenance cost estimate
/// * [notes] - Notes
@BuiltValue()
abstract class CreateMaintenanceDto
    implements Built<CreateMaintenanceDto, CreateMaintenanceDtoBuilder> {
  /// Equipment ID
  @BuiltValueField(wireName: r'equipment_id')
  String get equipmentId;

  /// Maintenance type
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Scheduled date
  @BuiltValueField(wireName: r'scheduled_date')
  String get scheduledDate;

  /// Description of maintenance needed
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Performed by / technician name
  @BuiltValueField(wireName: r'performed_by')
  String? get performedBy;

  /// Exact decimal maintenance cost estimate
  @BuiltValueField(wireName: r'cost')
  String? get cost;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateMaintenanceDto._();

  factory CreateMaintenanceDto([void updates(CreateMaintenanceDtoBuilder b)]) =
      _$CreateMaintenanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMaintenanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMaintenanceDto> get serializer =>
      _$CreateMaintenanceDtoSerializer();
}

class _$CreateMaintenanceDtoSerializer
    implements PrimitiveSerializer<CreateMaintenanceDto> {
  @override
  final Iterable<Type> types = const [
    CreateMaintenanceDto,
    _$CreateMaintenanceDto,
  ];

  @override
  final String wireName = r'CreateMaintenanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMaintenanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'equipment_id';
    yield serializers.serialize(
      object.equipmentId,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'scheduled_date';
    yield serializers.serialize(
      object.scheduledDate,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.performedBy != null) {
      yield r'performed_by';
      yield serializers.serialize(
        object.performedBy,
        specifiedType: const FullType(String),
      );
    }
    if (object.cost != null) {
      yield r'cost';
      yield serializers.serialize(
        object.cost,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMaintenanceDto object, {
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
    required CreateMaintenanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'equipment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.equipmentId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'scheduled_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scheduledDate = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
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
        case r'performed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performedBy = valueDes;
          break;
        case r'cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cost = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMaintenanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMaintenanceDtoBuilder();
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
