//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_calendar_policy_dto.g.dart';

/// InstitutionModelCalendarPolicyDto
///
/// Properties:
/// * [calendarRef] - Reference to the institution calendar definition.
/// * [timezone] - IANA time zone, e.g. Africa/Lagos.
@BuiltValue()
abstract class InstitutionModelCalendarPolicyDto
    implements
        Built<
          InstitutionModelCalendarPolicyDto,
          InstitutionModelCalendarPolicyDtoBuilder
        > {
  /// Reference to the institution calendar definition.
  @BuiltValueField(wireName: r'calendar_ref')
  String? get calendarRef;

  /// IANA time zone, e.g. Africa/Lagos.
  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  InstitutionModelCalendarPolicyDto._();

  factory InstitutionModelCalendarPolicyDto([
    void updates(InstitutionModelCalendarPolicyDtoBuilder b),
  ]) = _$InstitutionModelCalendarPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelCalendarPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelCalendarPolicyDto> get serializer =>
      _$InstitutionModelCalendarPolicyDtoSerializer();
}

class _$InstitutionModelCalendarPolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelCalendarPolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelCalendarPolicyDto,
    _$InstitutionModelCalendarPolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelCalendarPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelCalendarPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.calendarRef != null) {
      yield r'calendar_ref';
      yield serializers.serialize(
        object.calendarRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.timezone != null) {
      yield r'timezone';
      yield serializers.serialize(
        object.timezone,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelCalendarPolicyDto object, {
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
    required InstitutionModelCalendarPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'calendar_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarRef = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelCalendarPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelCalendarPolicyDtoBuilder();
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
