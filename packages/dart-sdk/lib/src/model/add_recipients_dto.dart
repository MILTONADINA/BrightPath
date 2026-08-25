//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recipient_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_recipients_dto.g.dart';

/// AddRecipientsDto
///
/// Properties:
/// * [communicationId]
/// * [recipients]
@BuiltValue()
abstract class AddRecipientsDto
    implements Built<AddRecipientsDto, AddRecipientsDtoBuilder> {
  @BuiltValueField(wireName: r'communicationId')
  String get communicationId;

  @BuiltValueField(wireName: r'recipients')
  BuiltList<RecipientItemDto> get recipients;

  AddRecipientsDto._();

  factory AddRecipientsDto([void updates(AddRecipientsDtoBuilder b)]) =
      _$AddRecipientsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddRecipientsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddRecipientsDto> get serializer =>
      _$AddRecipientsDtoSerializer();
}

class _$AddRecipientsDtoSerializer
    implements PrimitiveSerializer<AddRecipientsDto> {
  @override
  final Iterable<Type> types = const [AddRecipientsDto, _$AddRecipientsDto];

  @override
  final String wireName = r'AddRecipientsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddRecipientsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'communicationId';
    yield serializers.serialize(
      object.communicationId,
      specifiedType: const FullType(String),
    );
    yield r'recipients';
    yield serializers.serialize(
      object.recipients,
      specifiedType: const FullType(BuiltList, [FullType(RecipientItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AddRecipientsDto object, {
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
    required AddRecipientsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'communicationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.communicationId = valueDes;
          break;
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecipientItemDto),
                    ]),
                  )
                  as BuiltList<RecipientItemDto>;
          result.recipients.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddRecipientsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddRecipientsDtoBuilder();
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
