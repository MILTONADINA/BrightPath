//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_maintenance_request_dto.g.dart';

/// UpdateMaintenanceRequestDto
///
/// Properties:
/// * [status]
/// * [title]
/// * [description]
/// * [category]
/// * [priority]
/// * [location]
/// * [assignedTo]
/// * [notes]
@BuiltValue()
abstract class UpdateMaintenanceRequestDto
    implements
        Built<UpdateMaintenanceRequestDto, UpdateMaintenanceRequestDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  UpdateMaintenanceRequestDtoStatusEnum? get status;
  // enum statusEnum {  pending,  in_progress,  completed,  cancelled,  };

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'priority')
  UpdateMaintenanceRequestDtoPriorityEnum? get priority;
  // enum priorityEnum {  low,  normal,  high,  urgent,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'assigned_to')
  String? get assignedTo;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateMaintenanceRequestDto._();

  factory UpdateMaintenanceRequestDto([
    void updates(UpdateMaintenanceRequestDtoBuilder b),
  ]) = _$UpdateMaintenanceRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateMaintenanceRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateMaintenanceRequestDto> get serializer =>
      _$UpdateMaintenanceRequestDtoSerializer();
}

class _$UpdateMaintenanceRequestDtoSerializer
    implements PrimitiveSerializer<UpdateMaintenanceRequestDto> {
  @override
  final Iterable<Type> types = const [
    UpdateMaintenanceRequestDto,
    _$UpdateMaintenanceRequestDto,
  ];

  @override
  final String wireName = r'UpdateMaintenanceRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateMaintenanceRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateMaintenanceRequestDtoStatusEnum),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(UpdateMaintenanceRequestDtoPriorityEnum),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.assignedTo != null) {
      yield r'assigned_to';
      yield serializers.serialize(
        object.assignedTo,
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
    UpdateMaintenanceRequestDto object, {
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
    required UpdateMaintenanceRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateMaintenanceRequestDtoStatusEnum,
                    ),
                  )
                  as UpdateMaintenanceRequestDtoStatusEnum;
          result.status = valueDes;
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateMaintenanceRequestDtoPriorityEnum,
                    ),
                  )
                  as UpdateMaintenanceRequestDtoPriorityEnum;
          result.priority = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'assigned_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedTo = valueDes;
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
  UpdateMaintenanceRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateMaintenanceRequestDtoBuilder();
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

class UpdateMaintenanceRequestDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdateMaintenanceRequestDtoStatusEnum pending =
      _$updateMaintenanceRequestDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const UpdateMaintenanceRequestDtoStatusEnum inProgress =
      _$updateMaintenanceRequestDtoStatusEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdateMaintenanceRequestDtoStatusEnum completed =
      _$updateMaintenanceRequestDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpdateMaintenanceRequestDtoStatusEnum cancelled =
      _$updateMaintenanceRequestDtoStatusEnum_cancelled;

  static Serializer<UpdateMaintenanceRequestDtoStatusEnum> get serializer =>
      _$updateMaintenanceRequestDtoStatusEnumSerializer;

  const UpdateMaintenanceRequestDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateMaintenanceRequestDtoStatusEnum> get values =>
      _$updateMaintenanceRequestDtoStatusEnumValues;
  static UpdateMaintenanceRequestDtoStatusEnum valueOf(String name) =>
      _$updateMaintenanceRequestDtoStatusEnumValueOf(name);
}

class UpdateMaintenanceRequestDtoPriorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const UpdateMaintenanceRequestDtoPriorityEnum low =
      _$updateMaintenanceRequestDtoPriorityEnum_low;
  @BuiltValueEnumConst(wireName: r'normal')
  static const UpdateMaintenanceRequestDtoPriorityEnum normal =
      _$updateMaintenanceRequestDtoPriorityEnum_normal;
  @BuiltValueEnumConst(wireName: r'high')
  static const UpdateMaintenanceRequestDtoPriorityEnum high =
      _$updateMaintenanceRequestDtoPriorityEnum_high;
  @BuiltValueEnumConst(wireName: r'urgent')
  static const UpdateMaintenanceRequestDtoPriorityEnum urgent =
      _$updateMaintenanceRequestDtoPriorityEnum_urgent;

  static Serializer<UpdateMaintenanceRequestDtoPriorityEnum> get serializer =>
      _$updateMaintenanceRequestDtoPriorityEnumSerializer;

  const UpdateMaintenanceRequestDtoPriorityEnum._(String name) : super(name);

  static BuiltSet<UpdateMaintenanceRequestDtoPriorityEnum> get values =>
      _$updateMaintenanceRequestDtoPriorityEnumValues;
  static UpdateMaintenanceRequestDtoPriorityEnum valueOf(String name) =>
      _$updateMaintenanceRequestDtoPriorityEnumValueOf(name);
}
