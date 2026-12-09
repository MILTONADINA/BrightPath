//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/durable_process_file_record_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_attach_file_dto.g.dart';

/// DurableProcessAttachFileDto
///
/// Properties:
/// * [recordRef]
/// * [purpose] - Attachment purpose. Must equal the purpose the object was reserved for.
/// * [intentId] - Client intent id; a replay with the same intent returns the same link.
@BuiltValue()
abstract class DurableProcessAttachFileDto
    implements
        Built<DurableProcessAttachFileDto, DurableProcessAttachFileDtoBuilder> {
  @BuiltValueField(wireName: r'record_ref')
  DurableProcessFileRecordRefDto get recordRef;

  /// Attachment purpose. Must equal the purpose the object was reserved for.
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Client intent id; a replay with the same intent returns the same link.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessAttachFileDto._();

  factory DurableProcessAttachFileDto([
    void updates(DurableProcessAttachFileDtoBuilder b),
  ]) = _$DurableProcessAttachFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAttachFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAttachFileDto> get serializer =>
      _$DurableProcessAttachFileDtoSerializer();
}

class _$DurableProcessAttachFileDtoSerializer
    implements PrimitiveSerializer<DurableProcessAttachFileDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAttachFileDto,
    _$DurableProcessAttachFileDto,
  ];

  @override
  final String wireName = r'DurableProcessAttachFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAttachFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'record_ref';
    yield serializers.serialize(
      object.recordRef,
      specifiedType: const FullType(DurableProcessFileRecordRefDto),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAttachFileDto object, {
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
    required DurableProcessAttachFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'record_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessFileRecordRefDto,
                    ),
                  )
                  as DurableProcessFileRecordRefDto;
          result.recordRef.replace(valueDes);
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAttachFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAttachFileDtoBuilder();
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
