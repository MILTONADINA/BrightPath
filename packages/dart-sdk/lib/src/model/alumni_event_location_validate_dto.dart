//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_location_validate_dto.g.dart';

/// AlumniEventLocationValidateDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [organizationId]
/// * [kind]
/// * [venueRef] - School venue reference
/// * [externalRef] - External destination (refused: O-46-1)
@BuiltValue()
abstract class AlumniEventLocationValidateDto
    implements
        Built<
          AlumniEventLocationValidateDto,
          AlumniEventLocationValidateDtoBuilder
        > {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'kind')
  AlumniEventLocationValidateDtoKindEnum get kind;
  // enum kindEnum {  SCHOOL_VENUE,  EXTERNAL,  };

  /// School venue reference
  @BuiltValueField(wireName: r'venue_ref')
  String? get venueRef;

  /// External destination (refused: O-46-1)
  @BuiltValueField(wireName: r'external_ref')
  String? get externalRef;

  AlumniEventLocationValidateDto._();

  factory AlumniEventLocationValidateDto([
    void updates(AlumniEventLocationValidateDtoBuilder b),
  ]) = _$AlumniEventLocationValidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventLocationValidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventLocationValidateDto> get serializer =>
      _$AlumniEventLocationValidateDtoSerializer();
}

class _$AlumniEventLocationValidateDtoSerializer
    implements PrimitiveSerializer<AlumniEventLocationValidateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventLocationValidateDto,
    _$AlumniEventLocationValidateDto,
  ];

  @override
  final String wireName = r'AlumniEventLocationValidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventLocationValidateDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AlumniEventLocationValidateDtoKindEnum),
    );
    if (object.venueRef != null) {
      yield r'venue_ref';
      yield serializers.serialize(
        object.venueRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.externalRef != null) {
      yield r'external_ref';
      yield serializers.serialize(
        object.externalRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventLocationValidateDto object, {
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
    required AlumniEventLocationValidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventLocationValidateDtoKindEnum,
                    ),
                  )
                  as AlumniEventLocationValidateDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'venue_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venueRef = valueDes;
          break;
        case r'external_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventLocationValidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventLocationValidateDtoBuilder();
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

class AlumniEventLocationValidateDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL_VENUE')
  static const AlumniEventLocationValidateDtoKindEnum SCHOOL_VENUE =
      _$alumniEventLocationValidateDtoKindEnum_SCHOOL_VENUE;
  @BuiltValueEnumConst(wireName: r'EXTERNAL')
  static const AlumniEventLocationValidateDtoKindEnum EXTERNAL =
      _$alumniEventLocationValidateDtoKindEnum_EXTERNAL;

  static Serializer<AlumniEventLocationValidateDtoKindEnum> get serializer =>
      _$alumniEventLocationValidateDtoKindEnumSerializer;

  const AlumniEventLocationValidateDtoKindEnum._(String name) : super(name);

  static BuiltSet<AlumniEventLocationValidateDtoKindEnum> get values =>
      _$alumniEventLocationValidateDtoKindEnumValues;
  static AlumniEventLocationValidateDtoKindEnum valueOf(String name) =>
      _$alumniEventLocationValidateDtoKindEnumValueOf(name);
}
