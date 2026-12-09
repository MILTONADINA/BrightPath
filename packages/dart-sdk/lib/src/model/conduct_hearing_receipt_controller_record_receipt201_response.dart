//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/conduct_hearing_receipt_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_hearing_receipt_controller_record_receipt201_response.g.dart';

/// ConductHearingReceiptControllerRecordReceipt201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ConductHearingReceiptControllerRecordReceipt201Response
    implements
        Built<
          ConductHearingReceiptControllerRecordReceipt201Response,
          ConductHearingReceiptControllerRecordReceipt201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ConductHearingReceiptView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ConductHearingReceiptControllerRecordReceipt201Response._();

  factory ConductHearingReceiptControllerRecordReceipt201Response([
    void updates(
      ConductHearingReceiptControllerRecordReceipt201ResponseBuilder b,
    ),
  ]) = _$ConductHearingReceiptControllerRecordReceipt201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ConductHearingReceiptControllerRecordReceipt201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductHearingReceiptControllerRecordReceipt201Response>
  get serializer =>
      _$ConductHearingReceiptControllerRecordReceipt201ResponseSerializer();
}

class _$ConductHearingReceiptControllerRecordReceipt201ResponseSerializer
    implements
        PrimitiveSerializer<
          ConductHearingReceiptControllerRecordReceipt201Response
        > {
  @override
  final Iterable<Type> types = const [
    ConductHearingReceiptControllerRecordReceipt201Response,
    _$ConductHearingReceiptControllerRecordReceipt201Response,
  ];

  @override
  final String wireName =
      r'ConductHearingReceiptControllerRecordReceipt201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductHearingReceiptControllerRecordReceipt201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(ConductHearingReceiptView),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductHearingReceiptControllerRecordReceipt201Response object, {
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
    required ConductHearingReceiptControllerRecordReceipt201ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ConductHearingReceiptView),
                  )
                  as ConductHearingReceiptView;
          result.data.replace(valueDes);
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
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductHearingReceiptControllerRecordReceipt201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ConductHearingReceiptControllerRecordReceipt201ResponseBuilder();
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
