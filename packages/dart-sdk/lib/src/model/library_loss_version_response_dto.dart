//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_version_response_dto.g.dart';

/// LibraryLossVersionResponseDto
///
/// Properties:
/// * [version]
/// * [kind]
/// * [notes]
/// * [recordedBy]
/// * [reviewedBy]
/// * [supersedesVersion]
@BuiltValue()
abstract class LibraryLossVersionResponseDto
    implements
        Built<
          LibraryLossVersionResponseDto,
          LibraryLossVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  LibraryLossVersionResponseDtoKindEnum get kind;
  // enum kindEnum {  LOST,  DAMAGED,  };

  @BuiltValueField(wireName: r'notes')
  String get notes;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'reviewed_by')
  String? get reviewedBy;

  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  LibraryLossVersionResponseDto._();

  factory LibraryLossVersionResponseDto([
    void updates(LibraryLossVersionResponseDtoBuilder b),
  ]) = _$LibraryLossVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossVersionResponseDto> get serializer =>
      _$LibraryLossVersionResponseDtoSerializer();
}

class _$LibraryLossVersionResponseDtoSerializer
    implements PrimitiveSerializer<LibraryLossVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLossVersionResponseDto,
    _$LibraryLossVersionResponseDto,
  ];

  @override
  final String wireName = r'LibraryLossVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LibraryLossVersionResponseDtoKindEnum),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_by';
    yield object.reviewedBy == null
        ? null
        : serializers.serialize(
            object.reviewedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLossVersionResponseDto object, {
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
    required LibraryLossVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossVersionResponseDtoKindEnum,
                    ),
                  )
                  as LibraryLossVersionResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'reviewed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewedBy = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLossVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossVersionResponseDtoBuilder();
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

class LibraryLossVersionResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOST')
  static const LibraryLossVersionResponseDtoKindEnum LOST =
      _$libraryLossVersionResponseDtoKindEnum_LOST;
  @BuiltValueEnumConst(wireName: r'DAMAGED')
  static const LibraryLossVersionResponseDtoKindEnum DAMAGED =
      _$libraryLossVersionResponseDtoKindEnum_DAMAGED;

  static Serializer<LibraryLossVersionResponseDtoKindEnum> get serializer =>
      _$libraryLossVersionResponseDtoKindEnumSerializer;

  const LibraryLossVersionResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<LibraryLossVersionResponseDtoKindEnum> get values =>
      _$libraryLossVersionResponseDtoKindEnumValues;
  static LibraryLossVersionResponseDtoKindEnum valueOf(String name) =>
      _$libraryLossVersionResponseDtoKindEnumValueOf(name);
}
