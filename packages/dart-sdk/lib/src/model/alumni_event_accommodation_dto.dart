//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_accommodation_dto.g.dart';

/// AlumniEventAccommodationDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [operationalAdjustment] - Minimum operational adjustment
/// * [protectedBasis] - Protected basis (restricted partition)
@BuiltValue()
abstract class AlumniEventAccommodationDto
    implements
        Built<AlumniEventAccommodationDto, AlumniEventAccommodationDtoBuilder> {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Minimum operational adjustment
  @BuiltValueField(wireName: r'operational_adjustment')
  String get operationalAdjustment;

  /// Protected basis (restricted partition)
  @BuiltValueField(wireName: r'protected_basis')
  String? get protectedBasis;

  AlumniEventAccommodationDto._();

  factory AlumniEventAccommodationDto([
    void updates(AlumniEventAccommodationDtoBuilder b),
  ]) = _$AlumniEventAccommodationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventAccommodationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventAccommodationDto> get serializer =>
      _$AlumniEventAccommodationDtoSerializer();
}

class _$AlumniEventAccommodationDtoSerializer
    implements PrimitiveSerializer<AlumniEventAccommodationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventAccommodationDto,
    _$AlumniEventAccommodationDto,
  ];

  @override
  final String wireName = r'AlumniEventAccommodationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventAccommodationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'operational_adjustment';
    yield serializers.serialize(
      object.operationalAdjustment,
      specifiedType: const FullType(String),
    );
    if (object.protectedBasis != null) {
      yield r'protected_basis';
      yield serializers.serialize(
        object.protectedBasis,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventAccommodationDto object, {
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
    required AlumniEventAccommodationDtoBuilder result,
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
        case r'operational_adjustment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationalAdjustment = valueDes;
          break;
        case r'protected_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.protectedBasis = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventAccommodationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventAccommodationDtoBuilder();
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
