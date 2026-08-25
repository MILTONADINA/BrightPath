//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'suspend_school_dto.g.dart';

/// SuspendSchoolDto
///
/// Properties:
/// * [active] - Whether the school is active
/// * [metadata] - Suspension audit metadata stored in settings
@BuiltValue()
abstract class SuspendSchoolDto
    implements Built<SuspendSchoolDto, SuspendSchoolDtoBuilder> {
  /// Whether the school is active
  @BuiltValueField(wireName: r'active')
  bool? get active;

  /// Suspension audit metadata stored in settings
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  SuspendSchoolDto._();

  factory SuspendSchoolDto([void updates(SuspendSchoolDtoBuilder b)]) =
      _$SuspendSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SuspendSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SuspendSchoolDto> get serializer =>
      _$SuspendSchoolDtoSerializer();
}

class _$SuspendSchoolDtoSerializer
    implements PrimitiveSerializer<SuspendSchoolDto> {
  @override
  final Iterable<Type> types = const [SuspendSchoolDto, _$SuspendSchoolDto];

  @override
  final String wireName = r'SuspendSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SuspendSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.active != null) {
      yield r'active';
      yield serializers.serialize(
        object.active,
        specifiedType: const FullType(bool),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SuspendSchoolDto object, {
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
    required SuspendSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.active = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SuspendSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SuspendSchoolDtoBuilder();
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
