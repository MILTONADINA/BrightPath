//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_reservation_response_dto.g.dart';

/// FileIssuanceReservationResponseDto
///
/// Properties:
/// * [reservationId]
/// * [uploadUrl] - One-purpose transfer capability; never persist it
/// * [expiresAt]
@BuiltValue()
abstract class FileIssuanceReservationResponseDto
    implements
        Built<
          FileIssuanceReservationResponseDto,
          FileIssuanceReservationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservationId')
  String get reservationId;

  /// One-purpose transfer capability; never persist it
  @BuiltValueField(wireName: r'uploadUrl')
  String get uploadUrl;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime get expiresAt;

  FileIssuanceReservationResponseDto._();

  factory FileIssuanceReservationResponseDto([
    void updates(FileIssuanceReservationResponseDtoBuilder b),
  ]) = _$FileIssuanceReservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceReservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceReservationResponseDto> get serializer =>
      _$FileIssuanceReservationResponseDtoSerializer();
}

class _$FileIssuanceReservationResponseDtoSerializer
    implements PrimitiveSerializer<FileIssuanceReservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceReservationResponseDto,
    _$FileIssuanceReservationResponseDto,
  ];

  @override
  final String wireName = r'FileIssuanceReservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceReservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservationId';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'uploadUrl';
    yield serializers.serialize(
      object.uploadUrl,
      specifiedType: const FullType(String),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceReservationResponseDto object, {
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
    required FileIssuanceReservationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'uploadUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadUrl = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceReservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceReservationResponseDtoBuilder();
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
