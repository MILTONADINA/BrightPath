//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_staff_ref_dto.g.dart';

/// LeaveStaffRefDto
///
/// Properties:
/// * [id]
/// * [staffNumber]
/// * [profiles]
@BuiltValue()
abstract class LeaveStaffRefDto
    implements Built<LeaveStaffRefDto, LeaveStaffRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_number')
  JsonObject? get staffNumber;

  @BuiltValueField(wireName: r'profiles')
  BuiltMap<String, JsonObject?>? get profiles;

  LeaveStaffRefDto._();

  factory LeaveStaffRefDto([void updates(LeaveStaffRefDtoBuilder b)]) =
      _$LeaveStaffRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveStaffRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveStaffRefDto> get serializer =>
      _$LeaveStaffRefDtoSerializer();
}

class _$LeaveStaffRefDtoSerializer
    implements PrimitiveSerializer<LeaveStaffRefDto> {
  @override
  final Iterable<Type> types = const [LeaveStaffRefDto, _$LeaveStaffRefDto];

  @override
  final String wireName = r'LeaveStaffRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveStaffRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.staffNumber != null) {
      yield r'staff_number';
      yield serializers.serialize(
        object.staffNumber,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.profiles != null) {
      yield r'profiles';
      yield serializers.serialize(
        object.profiles,
        specifiedType: const FullType.nullable(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveStaffRefDto object, {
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
    required LeaveStaffRefDtoBuilder result,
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
        case r'staff_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.staffNumber = valueDes;
          break;
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveStaffRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveStaffRefDtoBuilder();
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
