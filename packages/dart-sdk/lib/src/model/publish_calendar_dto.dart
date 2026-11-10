//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_calendar_dto.g.dart';

/// PublishCalendarDto
///
/// Properties:
/// * [intentId] - Client intent id
/// * [organizationId] - School (organization) the calendar belongs to
@BuiltValue()
abstract class PublishCalendarDto
    implements Built<PublishCalendarDto, PublishCalendarDtoBuilder> {
  /// Client intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) the calendar belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  PublishCalendarDto._();

  factory PublishCalendarDto([void updates(PublishCalendarDtoBuilder b)]) =
      _$PublishCalendarDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishCalendarDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishCalendarDto> get serializer =>
      _$PublishCalendarDtoSerializer();
}

class _$PublishCalendarDtoSerializer
    implements PrimitiveSerializer<PublishCalendarDto> {
  @override
  final Iterable<Type> types = const [PublishCalendarDto, _$PublishCalendarDto];

  @override
  final String wireName = r'PublishCalendarDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishCalendarDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishCalendarDto object, {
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
    required PublishCalendarDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishCalendarDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishCalendarDtoBuilder();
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
