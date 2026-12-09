//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_document_response_dto.g.dart';

/// FileIssuanceDocumentResponseDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [state]
/// * [stateChangedAt]
/// * [ageSeconds]
/// * [stuck] - Source-frozen/generating longer than the stuck threshold
/// * [supersedesId]
/// * [issuedAt]
@BuiltValue()
abstract class FileIssuanceDocumentResponseDto
    implements
        Built<
          FileIssuanceDocumentResponseDto,
          FileIssuanceDocumentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'state')
  FileIssuanceDocumentResponseDtoStateEnum get state;
  // enum stateEnum {  REQUESTED,  SOURCE_FROZEN,  GENERATING,  VERIFIED,  ISSUED,  CONFLICT,  FAILED,  };

  @BuiltValueField(wireName: r'stateChangedAt')
  DateTime get stateChangedAt;

  @BuiltValueField(wireName: r'ageSeconds')
  num get ageSeconds;

  /// Source-frozen/generating longer than the stuck threshold
  @BuiltValueField(wireName: r'stuck')
  bool get stuck;

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  @BuiltValueField(wireName: r'issuedAt')
  DateTime? get issuedAt;

  FileIssuanceDocumentResponseDto._();

  factory FileIssuanceDocumentResponseDto([
    void updates(FileIssuanceDocumentResponseDtoBuilder b),
  ]) = _$FileIssuanceDocumentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceDocumentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceDocumentResponseDto> get serializer =>
      _$FileIssuanceDocumentResponseDtoSerializer();
}

class _$FileIssuanceDocumentResponseDtoSerializer
    implements PrimitiveSerializer<FileIssuanceDocumentResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceDocumentResponseDto,
    _$FileIssuanceDocumentResponseDto,
  ];

  @override
  final String wireName = r'FileIssuanceDocumentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceDocumentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(FileIssuanceDocumentResponseDtoStateEnum),
    );
    yield r'stateChangedAt';
    yield serializers.serialize(
      object.stateChangedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ageSeconds';
    yield serializers.serialize(
      object.ageSeconds,
      specifiedType: const FullType(num),
    );
    yield r'stuck';
    yield serializers.serialize(
      object.stuck,
      specifiedType: const FullType(bool),
    );
    yield r'supersedesId';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issuedAt';
    yield object.issuedAt == null
        ? null
        : serializers.serialize(
            object.issuedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceDocumentResponseDto object, {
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
    required FileIssuanceDocumentResponseDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileIssuanceDocumentResponseDtoStateEnum,
                    ),
                  )
                  as FileIssuanceDocumentResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'stateChangedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.stateChangedAt = valueDes;
          break;
        case r'ageSeconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ageSeconds = valueDes;
          break;
        case r'stuck':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.stuck = valueDes;
          break;
        case r'supersedesId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'issuedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.issuedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceDocumentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceDocumentResponseDtoBuilder();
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

class FileIssuanceDocumentResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const FileIssuanceDocumentResponseDtoStateEnum REQUESTED =
      _$fileIssuanceDocumentResponseDtoStateEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'SOURCE_FROZEN')
  static const FileIssuanceDocumentResponseDtoStateEnum SOURCE_FROZEN =
      _$fileIssuanceDocumentResponseDtoStateEnum_SOURCE_FROZEN;
  @BuiltValueEnumConst(wireName: r'GENERATING')
  static const FileIssuanceDocumentResponseDtoStateEnum GENERATING =
      _$fileIssuanceDocumentResponseDtoStateEnum_GENERATING;
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const FileIssuanceDocumentResponseDtoStateEnum VERIFIED =
      _$fileIssuanceDocumentResponseDtoStateEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'ISSUED')
  static const FileIssuanceDocumentResponseDtoStateEnum ISSUED =
      _$fileIssuanceDocumentResponseDtoStateEnum_ISSUED;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const FileIssuanceDocumentResponseDtoStateEnum CONFLICT =
      _$fileIssuanceDocumentResponseDtoStateEnum_CONFLICT;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const FileIssuanceDocumentResponseDtoStateEnum FAILED =
      _$fileIssuanceDocumentResponseDtoStateEnum_FAILED;

  static Serializer<FileIssuanceDocumentResponseDtoStateEnum> get serializer =>
      _$fileIssuanceDocumentResponseDtoStateEnumSerializer;

  const FileIssuanceDocumentResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<FileIssuanceDocumentResponseDtoStateEnum> get values =>
      _$fileIssuanceDocumentResponseDtoStateEnumValues;
  static FileIssuanceDocumentResponseDtoStateEnum valueOf(String name) =>
      _$fileIssuanceDocumentResponseDtoStateEnumValueOf(name);
}
