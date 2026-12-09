//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_lifecycle_transition_response_dto.g.dart';

/// FileLifecycleTransitionResponseDto
///
/// Properties:
/// * [id]
/// * [lifecycleState]
/// * [reason] - Refusal reason class when REJECTED
@BuiltValue()
abstract class FileLifecycleTransitionResponseDto
    implements
        Built<
          FileLifecycleTransitionResponseDto,
          FileLifecycleTransitionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'lifecycle_state')
  FileLifecycleTransitionResponseDtoLifecycleStateEnum get lifecycleState;
  // enum lifecycleStateEnum {  QUARANTINED,  USABLE,  REJECTED,  };

  /// Refusal reason class when REJECTED
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  FileLifecycleTransitionResponseDto._();

  factory FileLifecycleTransitionResponseDto([
    void updates(FileLifecycleTransitionResponseDtoBuilder b),
  ]) = _$FileLifecycleTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileLifecycleTransitionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileLifecycleTransitionResponseDto> get serializer =>
      _$FileLifecycleTransitionResponseDtoSerializer();
}

class _$FileLifecycleTransitionResponseDtoSerializer
    implements PrimitiveSerializer<FileLifecycleTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileLifecycleTransitionResponseDto,
    _$FileLifecycleTransitionResponseDto,
  ];

  @override
  final String wireName = r'FileLifecycleTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileLifecycleTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'lifecycle_state';
    yield serializers.serialize(
      object.lifecycleState,
      specifiedType: const FullType(
        FileLifecycleTransitionResponseDtoLifecycleStateEnum,
      ),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileLifecycleTransitionResponseDto object, {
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
    required FileLifecycleTransitionResponseDtoBuilder result,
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
        case r'lifecycle_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileLifecycleTransitionResponseDtoLifecycleStateEnum,
                    ),
                  )
                  as FileLifecycleTransitionResponseDtoLifecycleStateEnum;
          result.lifecycleState = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileLifecycleTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileLifecycleTransitionResponseDtoBuilder();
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

class FileLifecycleTransitionResponseDtoLifecycleStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const FileLifecycleTransitionResponseDtoLifecycleStateEnum
  QUARANTINED =
      _$fileLifecycleTransitionResponseDtoLifecycleStateEnum_QUARANTINED;
  @BuiltValueEnumConst(wireName: r'USABLE')
  static const FileLifecycleTransitionResponseDtoLifecycleStateEnum USABLE =
      _$fileLifecycleTransitionResponseDtoLifecycleStateEnum_USABLE;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const FileLifecycleTransitionResponseDtoLifecycleStateEnum REJECTED =
      _$fileLifecycleTransitionResponseDtoLifecycleStateEnum_REJECTED;

  static Serializer<FileLifecycleTransitionResponseDtoLifecycleStateEnum>
  get serializer =>
      _$fileLifecycleTransitionResponseDtoLifecycleStateEnumSerializer;

  const FileLifecycleTransitionResponseDtoLifecycleStateEnum._(String name)
    : super(name);

  static BuiltSet<FileLifecycleTransitionResponseDtoLifecycleStateEnum>
  get values => _$fileLifecycleTransitionResponseDtoLifecycleStateEnumValues;
  static FileLifecycleTransitionResponseDtoLifecycleStateEnum valueOf(
    String name,
  ) => _$fileLifecycleTransitionResponseDtoLifecycleStateEnumValueOf(name);
}
