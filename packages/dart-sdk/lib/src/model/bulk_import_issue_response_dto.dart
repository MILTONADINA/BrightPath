//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bulk_import_issue_response_dto_value.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_issue_response_dto.g.dart';

/// BulkImportIssueResponseDto
///
/// Properties:
/// * [row]
/// * [field]
/// * [message]
/// * [value]
@BuiltValue()
abstract class BulkImportIssueResponseDto
    implements
        Built<BulkImportIssueResponseDto, BulkImportIssueResponseDtoBuilder> {
  @BuiltValueField(wireName: r'row')
  num get row;

  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'value')
  BulkImportIssueResponseDtoValue? get value;

  BulkImportIssueResponseDto._();

  factory BulkImportIssueResponseDto([
    void updates(BulkImportIssueResponseDtoBuilder b),
  ]) = _$BulkImportIssueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportIssueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportIssueResponseDto> get serializer =>
      _$BulkImportIssueResponseDtoSerializer();
}

class _$BulkImportIssueResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportIssueResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportIssueResponseDto,
    _$BulkImportIssueResponseDto,
  ];

  @override
  final String wireName = r'BulkImportIssueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportIssueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'row';
    yield serializers.serialize(object.row, specifiedType: const FullType(num));
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.value != null) {
      yield r'value';
      yield serializers.serialize(
        object.value,
        specifiedType: const FullType(BulkImportIssueResponseDtoValue),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportIssueResponseDto object, {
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
    required BulkImportIssueResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'row':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.row = valueDes;
          break;
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.field = valueDes;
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
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BulkImportIssueResponseDtoValue,
                    ),
                  )
                  as BulkImportIssueResponseDtoValue;
          result.value.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportIssueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportIssueResponseDtoBuilder();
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
