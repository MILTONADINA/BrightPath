//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_source_ref_dto.g.dart';

/// WorkLeaveSourceRefDto
///
/// Properties:
/// * [kind]
/// * [ref]
/// * [version] - Exact source version cited
@BuiltValue()
abstract class WorkLeaveSourceRefDto
    implements Built<WorkLeaveSourceRefDto, WorkLeaveSourceRefDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'ref')
  String get ref;

  /// Exact source version cited
  @BuiltValueField(wireName: r'version')
  String get version;

  WorkLeaveSourceRefDto._();

  factory WorkLeaveSourceRefDto([
    void updates(WorkLeaveSourceRefDtoBuilder b),
  ]) = _$WorkLeaveSourceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveSourceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveSourceRefDto> get serializer =>
      _$WorkLeaveSourceRefDtoSerializer();
}

class _$WorkLeaveSourceRefDtoSerializer
    implements PrimitiveSerializer<WorkLeaveSourceRefDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveSourceRefDto,
    _$WorkLeaveSourceRefDto,
  ];

  @override
  final String wireName = r'WorkLeaveSourceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveSourceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'ref';
    yield serializers.serialize(
      object.ref,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveSourceRefDto object, {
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
    required WorkLeaveSourceRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ref = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveSourceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveSourceRefDtoBuilder();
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
