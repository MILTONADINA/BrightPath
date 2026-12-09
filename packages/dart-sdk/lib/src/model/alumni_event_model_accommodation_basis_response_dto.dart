//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_event_model_accommodation_basis_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_accommodation_basis_response_dto.g.dart';

/// AlumniEventModelAccommodationBasisResponseDto
///
/// Properties:
/// * [reservationId]
/// * [items]
@BuiltValue()
abstract class AlumniEventModelAccommodationBasisResponseDto
    implements
        Built<
          AlumniEventModelAccommodationBasisResponseDto,
          AlumniEventModelAccommodationBasisResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniEventModelAccommodationBasisItemResponseDto> get items;

  AlumniEventModelAccommodationBasisResponseDto._();

  factory AlumniEventModelAccommodationBasisResponseDto([
    void updates(AlumniEventModelAccommodationBasisResponseDtoBuilder b),
  ]) = _$AlumniEventModelAccommodationBasisResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventModelAccommodationBasisResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelAccommodationBasisResponseDto>
  get serializer => _$AlumniEventModelAccommodationBasisResponseDtoSerializer();
}

class _$AlumniEventModelAccommodationBasisResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniEventModelAccommodationBasisResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelAccommodationBasisResponseDto,
    _$AlumniEventModelAccommodationBasisResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelAccommodationBasisResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelAccommodationBasisResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelAccommodationBasisItemResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelAccommodationBasisResponseDto object, {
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
    required AlumniEventModelAccommodationBasisResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        AlumniEventModelAccommodationBasisItemResponseDto,
                      ),
                    ]),
                  )
                  as BuiltList<
                    AlumniEventModelAccommodationBasisItemResponseDto
                  >;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelAccommodationBasisResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelAccommodationBasisResponseDtoBuilder();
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
