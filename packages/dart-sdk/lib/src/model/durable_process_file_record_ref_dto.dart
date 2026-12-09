//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_file_record_ref_dto.g.dart';

/// DurableProcessFileRecordRefDto
///
/// Properties:
/// * [type] - Registered business record type (server-side resolver required). Never a URL or path.
/// * [id] - Business record UUID
@BuiltValue()
abstract class DurableProcessFileRecordRefDto
    implements
        Built<
          DurableProcessFileRecordRefDto,
          DurableProcessFileRecordRefDtoBuilder
        > {
  /// Registered business record type (server-side resolver required). Never a URL or path.
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Business record UUID
  @BuiltValueField(wireName: r'id')
  String get id;

  DurableProcessFileRecordRefDto._();

  factory DurableProcessFileRecordRefDto([
    void updates(DurableProcessFileRecordRefDtoBuilder b),
  ]) = _$DurableProcessFileRecordRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessFileRecordRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessFileRecordRefDto> get serializer =>
      _$DurableProcessFileRecordRefDtoSerializer();
}

class _$DurableProcessFileRecordRefDtoSerializer
    implements PrimitiveSerializer<DurableProcessFileRecordRefDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessFileRecordRefDto,
    _$DurableProcessFileRecordRefDto,
  ];

  @override
  final String wireName = r'DurableProcessFileRecordRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessFileRecordRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessFileRecordRefDto object, {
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
    required DurableProcessFileRecordRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessFileRecordRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessFileRecordRefDtoBuilder();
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
