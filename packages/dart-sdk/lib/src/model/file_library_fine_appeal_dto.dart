//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_library_fine_appeal_dto.g.dart';

/// FileLibraryFineAppealDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [reasoning]
@BuiltValue()
abstract class FileLibraryFineAppealDto
    implements
        Built<FileLibraryFineAppealDto, FileLibraryFineAppealDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reasoning')
  String get reasoning;

  FileLibraryFineAppealDto._();

  factory FileLibraryFineAppealDto([
    void updates(FileLibraryFineAppealDtoBuilder b),
  ]) = _$FileLibraryFineAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileLibraryFineAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileLibraryFineAppealDto> get serializer =>
      _$FileLibraryFineAppealDtoSerializer();
}

class _$FileLibraryFineAppealDtoSerializer
    implements PrimitiveSerializer<FileLibraryFineAppealDto> {
  @override
  final Iterable<Type> types = const [
    FileLibraryFineAppealDto,
    _$FileLibraryFineAppealDto,
  ];

  @override
  final String wireName = r'FileLibraryFineAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileLibraryFineAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasoning';
    yield serializers.serialize(
      object.reasoning,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileLibraryFineAppealDto object, {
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
    required FileLibraryFineAppealDtoBuilder result,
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
        case r'reasoning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasoning = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileLibraryFineAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileLibraryFineAppealDtoBuilder();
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
