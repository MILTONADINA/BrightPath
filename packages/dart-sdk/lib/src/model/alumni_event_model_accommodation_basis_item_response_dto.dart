//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_accommodation_basis_item_response_dto.g.dart';

/// AlumniEventModelAccommodationBasisItemResponseDto
///
/// Properties:
/// * [id]
/// * [basis] - Protected accommodation basis
/// * [createdAt]
@BuiltValue()
abstract class AlumniEventModelAccommodationBasisItemResponseDto
    implements
        Built<
          AlumniEventModelAccommodationBasisItemResponseDto,
          AlumniEventModelAccommodationBasisItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Protected accommodation basis
  @BuiltValueField(wireName: r'basis')
  String get basis;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AlumniEventModelAccommodationBasisItemResponseDto._();

  factory AlumniEventModelAccommodationBasisItemResponseDto([
    void updates(AlumniEventModelAccommodationBasisItemResponseDtoBuilder b),
  ]) = _$AlumniEventModelAccommodationBasisItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventModelAccommodationBasisItemResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelAccommodationBasisItemResponseDto>
  get serializer =>
      _$AlumniEventModelAccommodationBasisItemResponseDtoSerializer();
}

class _$AlumniEventModelAccommodationBasisItemResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniEventModelAccommodationBasisItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelAccommodationBasisItemResponseDto,
    _$AlumniEventModelAccommodationBasisItemResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelAccommodationBasisItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelAccommodationBasisItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'basis';
    yield serializers.serialize(
      object.basis,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelAccommodationBasisItemResponseDto object, {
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
    required AlumniEventModelAccommodationBasisItemResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basis = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelAccommodationBasisItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelAccommodationBasisItemResponseDtoBuilder();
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
