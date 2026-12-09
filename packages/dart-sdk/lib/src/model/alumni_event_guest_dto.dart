//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_guest_dto.g.dart';

/// AlumniEventGuestDto
///
/// Properties:
/// * [displayName] - Minimum identity only
/// * [adultAttested] - Minor guests are refused (LB-08)
/// * [consentRef] - Current consent evidence
/// * [safeguardingRef]
@BuiltValue()
abstract class AlumniEventGuestDto
    implements Built<AlumniEventGuestDto, AlumniEventGuestDtoBuilder> {
  /// Minimum identity only
  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  /// Minor guests are refused (LB-08)
  @BuiltValueField(wireName: r'adult_attested')
  bool get adultAttested;

  /// Current consent evidence
  @BuiltValueField(wireName: r'consent_ref')
  String get consentRef;

  @BuiltValueField(wireName: r'safeguarding_ref')
  String? get safeguardingRef;

  AlumniEventGuestDto._();

  factory AlumniEventGuestDto([void updates(AlumniEventGuestDtoBuilder b)]) =
      _$AlumniEventGuestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventGuestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventGuestDto> get serializer =>
      _$AlumniEventGuestDtoSerializer();
}

class _$AlumniEventGuestDtoSerializer
    implements PrimitiveSerializer<AlumniEventGuestDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventGuestDto,
    _$AlumniEventGuestDto,
  ];

  @override
  final String wireName = r'AlumniEventGuestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventGuestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'adult_attested';
    yield serializers.serialize(
      object.adultAttested,
      specifiedType: const FullType(bool),
    );
    yield r'consent_ref';
    yield serializers.serialize(
      object.consentRef,
      specifiedType: const FullType(String),
    );
    if (object.safeguardingRef != null) {
      yield r'safeguarding_ref';
      yield serializers.serialize(
        object.safeguardingRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventGuestDto object, {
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
    required AlumniEventGuestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'adult_attested':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.adultAttested = valueDes;
          break;
        case r'consent_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentRef = valueDes;
          break;
        case r'safeguarding_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safeguardingRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventGuestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventGuestDtoBuilder();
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
