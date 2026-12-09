//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_read_receipt_dto.g.dart';

/// UpdateReadReceiptDto
///
/// Properties:
/// * [lastReadMessageId] - ID of the last message the user has read in this conversation. All messages up to and including this one are marked as read.
@BuiltValue()
abstract class UpdateReadReceiptDto
    implements Built<UpdateReadReceiptDto, UpdateReadReceiptDtoBuilder> {
  /// ID of the last message the user has read in this conversation. All messages up to and including this one are marked as read.
  @BuiltValueField(wireName: r'lastReadMessageId')
  String get lastReadMessageId;

  UpdateReadReceiptDto._();

  factory UpdateReadReceiptDto([void updates(UpdateReadReceiptDtoBuilder b)]) =
      _$UpdateReadReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateReadReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateReadReceiptDto> get serializer =>
      _$UpdateReadReceiptDtoSerializer();
}

class _$UpdateReadReceiptDtoSerializer
    implements PrimitiveSerializer<UpdateReadReceiptDto> {
  @override
  final Iterable<Type> types = const [
    UpdateReadReceiptDto,
    _$UpdateReadReceiptDto,
  ];

  @override
  final String wireName = r'UpdateReadReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateReadReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lastReadMessageId';
    yield serializers.serialize(
      object.lastReadMessageId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateReadReceiptDto object, {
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
    required UpdateReadReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lastReadMessageId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastReadMessageId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateReadReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateReadReceiptDtoBuilder();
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
