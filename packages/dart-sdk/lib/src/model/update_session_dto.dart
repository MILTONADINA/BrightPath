//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_session_dto.g.dart';

/// UpdateSessionDto
///
/// Properties:
/// * [sessionDate] - Session date
/// * [startTime] - Start time (HH:mm) → session_time
/// * [endTime] - End time (HH:mm) → duration_minutes
/// * [location] - Location/venue
/// * [notes] - Notes → description column
/// * [status] - New status; cancelling needs a reason and uses the cancel route
@BuiltValue()
abstract class UpdateSessionDto
    implements Built<UpdateSessionDto, UpdateSessionDtoBuilder> {
  /// Session date
  @BuiltValueField(wireName: r'session_date')
  String? get sessionDate;

  /// Start time (HH:mm) → session_time
  @BuiltValueField(wireName: r'start_time')
  String? get startTime;

  /// End time (HH:mm) → duration_minutes
  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  /// Location/venue
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Notes → description column
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// New status; cancelling needs a reason and uses the cancel route
  @BuiltValueField(wireName: r'status')
  UpdateSessionDtoStatusEnum? get status;
  // enum statusEnum {  scheduled,  completed,  };

  UpdateSessionDto._();

  factory UpdateSessionDto([void updates(UpdateSessionDtoBuilder b)]) =
      _$UpdateSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSessionDto> get serializer =>
      _$UpdateSessionDtoSerializer();
}

class _$UpdateSessionDtoSerializer
    implements PrimitiveSerializer<UpdateSessionDto> {
  @override
  final Iterable<Type> types = const [UpdateSessionDto, _$UpdateSessionDto];

  @override
  final String wireName = r'UpdateSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.sessionDate != null) {
      yield r'session_date';
      yield serializers.serialize(
        object.sessionDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.startTime != null) {
      yield r'start_time';
      yield serializers.serialize(
        object.startTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.endTime != null) {
      yield r'end_time';
      yield serializers.serialize(
        object.endTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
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
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateSessionDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSessionDto object, {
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
    required UpdateSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sessionDate = valueDes;
          break;
        case r'start_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endTime = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.location = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateSessionDtoStatusEnum),
          ) as UpdateSessionDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSessionDtoBuilder();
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

class UpdateSessionDtoStatusEnum extends EnumClass {
  /// New status; cancelling needs a reason and uses the cancel route
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const UpdateSessionDtoStatusEnum scheduled =
      _$updateSessionDtoStatusEnum_scheduled;

  /// New status; cancelling needs a reason and uses the cancel route
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdateSessionDtoStatusEnum completed =
      _$updateSessionDtoStatusEnum_completed;

  static Serializer<UpdateSessionDtoStatusEnum> get serializer =>
      _$updateSessionDtoStatusEnumSerializer;

  const UpdateSessionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateSessionDtoStatusEnum> get values =>
      _$updateSessionDtoStatusEnumValues;
  static UpdateSessionDtoStatusEnum valueOf(String name) =>
      _$updateSessionDtoStatusEnumValueOf(name);
}
