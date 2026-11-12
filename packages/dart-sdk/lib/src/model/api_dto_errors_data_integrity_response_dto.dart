//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_data_integrity_response_dto.g.dart';

/// ApiDtoErrorsDataIntegrityResponseDto
///
/// Properties:
/// * [orphanedStudents]
/// * [invalidInvoices]
@BuiltValue()
abstract class ApiDtoErrorsDataIntegrityResponseDto
    implements
        Built<
          ApiDtoErrorsDataIntegrityResponseDto,
          ApiDtoErrorsDataIntegrityResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'orphanedStudents')
  int get orphanedStudents;

  @BuiltValueField(wireName: r'invalidInvoices')
  int get invalidInvoices;

  ApiDtoErrorsDataIntegrityResponseDto._();

  factory ApiDtoErrorsDataIntegrityResponseDto([
    void updates(ApiDtoErrorsDataIntegrityResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsDataIntegrityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDataIntegrityResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDataIntegrityResponseDto> get serializer =>
      _$ApiDtoErrorsDataIntegrityResponseDtoSerializer();
}

class _$ApiDtoErrorsDataIntegrityResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsDataIntegrityResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDataIntegrityResponseDto,
    _$ApiDtoErrorsDataIntegrityResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDataIntegrityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDataIntegrityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'orphanedStudents';
    yield serializers.serialize(
      object.orphanedStudents,
      specifiedType: const FullType(int),
    );
    yield r'invalidInvoices';
    yield serializers.serialize(
      object.invalidInvoices,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsDataIntegrityResponseDto object, {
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
    required ApiDtoErrorsDataIntegrityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'orphanedStudents':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.orphanedStudents = valueDes;
          break;
        case r'invalidInvoices':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.invalidInvoices = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsDataIntegrityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDataIntegrityResponseDtoBuilder();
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
