//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/native_session_custody_storage_transfer_error_code.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_session_custody_storage_transfer_error_dto.g.dart';

/// NativeSessionCustodyStorageTransferErrorDto
///
/// Properties:
/// * [code]
/// * [message]
/// * [details]
@BuiltValue()
abstract class NativeSessionCustodyStorageTransferErrorDto
    implements
        Built<
          NativeSessionCustodyStorageTransferErrorDto,
          NativeSessionCustodyStorageTransferErrorDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  NativeSessionCustodyStorageTransferErrorCode get code;
  // enum codeEnum {  STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED,  STORAGE.TRANSFER.CLIENT_PATH_REFUSED,  STORAGE.TRANSFER.RESERVATION_NOT_FOUND,  STORAGE.TRANSFER.AUTHORITY_URL_REFUSED,  STORAGE.PROXY.BOUNDARY_DENIED,  };

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'details')
  BuiltMap<String, JsonObject?>? get details;

  NativeSessionCustodyStorageTransferErrorDto._();

  factory NativeSessionCustodyStorageTransferErrorDto([
    void updates(NativeSessionCustodyStorageTransferErrorDtoBuilder b),
  ]) = _$NativeSessionCustodyStorageTransferErrorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeSessionCustodyStorageTransferErrorDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeSessionCustodyStorageTransferErrorDto>
  get serializer => _$NativeSessionCustodyStorageTransferErrorDtoSerializer();
}

class _$NativeSessionCustodyStorageTransferErrorDtoSerializer
    implements
        PrimitiveSerializer<NativeSessionCustodyStorageTransferErrorDto> {
  @override
  final Iterable<Type> types = const [
    NativeSessionCustodyStorageTransferErrorDto,
    _$NativeSessionCustodyStorageTransferErrorDto,
  ];

  @override
  final String wireName = r'NativeSessionCustodyStorageTransferErrorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeSessionCustodyStorageTransferErrorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(
        NativeSessionCustodyStorageTransferErrorCode,
      ),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'details';
    yield object.details == null
        ? null
        : serializers.serialize(
            object.details,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeSessionCustodyStorageTransferErrorDto object, {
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
    required NativeSessionCustodyStorageTransferErrorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeSessionCustodyStorageTransferErrorCode,
                    ),
                  )
                  as NativeSessionCustodyStorageTransferErrorCode;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.details.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeSessionCustodyStorageTransferErrorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeSessionCustodyStorageTransferErrorDtoBuilder();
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
