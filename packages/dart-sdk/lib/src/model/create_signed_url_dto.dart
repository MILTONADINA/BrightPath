//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_signed_url_dto.g.dart';

/// CreateSignedUrlDto
///
/// Properties:
/// * [reservationId] - Confirmed upload reservation identifier.
/// * [sharedResourceId] - Shared resource identifier; mutually exclusive with reservationId.
/// * [fileIndex] - Index into the server-stored shared resource file list.
/// * [purpose]
/// * [bucket] - Deprecated; caller-chosen addresses are refused.
/// * [path] - Deprecated; caller-chosen addresses are refused.
/// * [expiresIn] - Requested signed-URL lifetime in seconds. The server grants at most 300 and defaults to that.
@BuiltValue()
abstract class CreateSignedUrlDto
    implements Built<CreateSignedUrlDto, CreateSignedUrlDtoBuilder> {
  /// Confirmed upload reservation identifier.
  @BuiltValueField(wireName: r'reservationId')
  String? get reservationId;

  /// Shared resource identifier; mutually exclusive with reservationId.
  @BuiltValueField(wireName: r'sharedResourceId')
  String? get sharedResourceId;

  /// Index into the server-stored shared resource file list.
  @BuiltValueField(wireName: r'fileIndex')
  num? get fileIndex;

  @BuiltValueField(wireName: r'purpose')
  CreateSignedUrlDtoPurposeEnum? get purpose;
  // enum purposeEnum {  download,  view,  };

  /// Deprecated; caller-chosen addresses are refused.
  @Deprecated('bucket has been deprecated')
  @BuiltValueField(wireName: r'bucket')
  String? get bucket;

  /// Deprecated; caller-chosen addresses are refused.
  @Deprecated('path has been deprecated')
  @BuiltValueField(wireName: r'path')
  String? get path;

  /// Requested signed-URL lifetime in seconds. The server grants at most 300 and defaults to that.
  @BuiltValueField(wireName: r'expiresIn')
  num? get expiresIn;

  CreateSignedUrlDto._();

  factory CreateSignedUrlDto([void updates(CreateSignedUrlDtoBuilder b)]) =
      _$CreateSignedUrlDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSignedUrlDtoBuilder b) => b
    ..fileIndex = 0
    ..purpose = CreateSignedUrlDtoPurposeEnum.valueOf('download');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSignedUrlDto> get serializer =>
      _$CreateSignedUrlDtoSerializer();
}

class _$CreateSignedUrlDtoSerializer
    implements PrimitiveSerializer<CreateSignedUrlDto> {
  @override
  final Iterable<Type> types = const [CreateSignedUrlDto, _$CreateSignedUrlDto];

  @override
  final String wireName = r'CreateSignedUrlDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSignedUrlDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reservationId != null) {
      yield r'reservationId';
      yield serializers.serialize(
        object.reservationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sharedResourceId != null) {
      yield r'sharedResourceId';
      yield serializers.serialize(
        object.sharedResourceId,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileIndex != null) {
      yield r'fileIndex';
      yield serializers.serialize(
        object.fileIndex,
        specifiedType: const FullType(num),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(CreateSignedUrlDtoPurposeEnum),
      );
    }
    if (object.bucket != null) {
      yield r'bucket';
      yield serializers.serialize(
        object.bucket,
        specifiedType: const FullType(String),
      );
    }
    if (object.path != null) {
      yield r'path';
      yield serializers.serialize(
        object.path,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresIn != null) {
      yield r'expiresIn';
      yield serializers.serialize(
        object.expiresIn,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSignedUrlDto object, {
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
    required CreateSignedUrlDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservationId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reservationId = valueDes;
          break;
        case r'sharedResourceId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sharedResourceId = valueDes;
          break;
        case r'fileIndex':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.fileIndex = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateSignedUrlDtoPurposeEnum),
          ) as CreateSignedUrlDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'bucket':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bucket = valueDes;
          break;
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.path = valueDes;
          break;
        case r'expiresIn':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiresIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSignedUrlDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSignedUrlDtoBuilder();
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

class CreateSignedUrlDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'download')
  static const CreateSignedUrlDtoPurposeEnum download =
      _$createSignedUrlDtoPurposeEnum_download;
  @BuiltValueEnumConst(wireName: r'view')
  static const CreateSignedUrlDtoPurposeEnum view =
      _$createSignedUrlDtoPurposeEnum_view;

  static Serializer<CreateSignedUrlDtoPurposeEnum> get serializer =>
      _$createSignedUrlDtoPurposeEnumSerializer;

  const CreateSignedUrlDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreateSignedUrlDtoPurposeEnum> get values =>
      _$createSignedUrlDtoPurposeEnumValues;
  static CreateSignedUrlDtoPurposeEnum valueOf(String name) =>
      _$createSignedUrlDtoPurposeEnumValueOf(name);
}
