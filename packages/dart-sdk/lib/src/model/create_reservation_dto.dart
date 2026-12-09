//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_reservation_dto.g.dart';

/// CreateReservationDto
///
/// Properties:
/// * [bookId] - Book ID to reserve
/// * [studentId] - Student ID making the reservation
@BuiltValue()
abstract class CreateReservationDto
    implements Built<CreateReservationDto, CreateReservationDtoBuilder> {
  /// Book ID to reserve
  @BuiltValueField(wireName: r'bookId')
  String get bookId;

  /// Student ID making the reservation
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  CreateReservationDto._();

  factory CreateReservationDto([void updates(CreateReservationDtoBuilder b)]) =
      _$CreateReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReservationDto> get serializer =>
      _$CreateReservationDtoSerializer();
}

class _$CreateReservationDtoSerializer
    implements PrimitiveSerializer<CreateReservationDto> {
  @override
  final Iterable<Type> types = const [
    CreateReservationDto,
    _$CreateReservationDto,
  ];

  @override
  final String wireName = r'CreateReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'bookId';
    yield serializers.serialize(
      object.bookId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReservationDto object, {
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
    required CreateReservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bookId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bookId = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReservationDtoBuilder();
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
