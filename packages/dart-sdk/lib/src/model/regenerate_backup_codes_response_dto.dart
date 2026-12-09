//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'regenerate_backup_codes_response_dto.g.dart';

/// RegenerateBackupCodesResponseDto
///
/// Properties:
/// * [backupCodes] - A fresh set of single-use recovery codes. All previous codes are invalidated. Shown ONCE — only hashes are stored server-side.
/// * [message] - Human-readable instructions
@BuiltValue()
abstract class RegenerateBackupCodesResponseDto
    implements
        Built<
          RegenerateBackupCodesResponseDto,
          RegenerateBackupCodesResponseDtoBuilder
        > {
  /// A fresh set of single-use recovery codes. All previous codes are invalidated. Shown ONCE — only hashes are stored server-side.
  @BuiltValueField(wireName: r'backupCodes')
  BuiltList<String> get backupCodes;

  /// Human-readable instructions
  @BuiltValueField(wireName: r'message')
  String get message;

  RegenerateBackupCodesResponseDto._();

  factory RegenerateBackupCodesResponseDto([
    void updates(RegenerateBackupCodesResponseDtoBuilder b),
  ]) = _$RegenerateBackupCodesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegenerateBackupCodesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegenerateBackupCodesResponseDto> get serializer =>
      _$RegenerateBackupCodesResponseDtoSerializer();
}

class _$RegenerateBackupCodesResponseDtoSerializer
    implements PrimitiveSerializer<RegenerateBackupCodesResponseDto> {
  @override
  final Iterable<Type> types = const [
    RegenerateBackupCodesResponseDto,
    _$RegenerateBackupCodesResponseDto,
  ];

  @override
  final String wireName = r'RegenerateBackupCodesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegenerateBackupCodesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'backupCodes';
    yield serializers.serialize(
      object.backupCodes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegenerateBackupCodesResponseDto object, {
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
    required RegenerateBackupCodesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'backupCodes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.backupCodes.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegenerateBackupCodesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegenerateBackupCodesResponseDtoBuilder();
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
