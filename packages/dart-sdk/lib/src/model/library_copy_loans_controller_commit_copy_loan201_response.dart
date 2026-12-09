//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/library_copy_loan_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_copy_loans_controller_commit_copy_loan201_response.g.dart';

/// LibraryCopyLoansControllerCommitCopyLoan201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LibraryCopyLoansControllerCommitCopyLoan201Response
    implements
        Built<
          LibraryCopyLoansControllerCommitCopyLoan201Response,
          LibraryCopyLoansControllerCommitCopyLoan201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LibraryCopyLoanView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LibraryCopyLoansControllerCommitCopyLoan201Response._();

  factory LibraryCopyLoansControllerCommitCopyLoan201Response([
    void updates(LibraryCopyLoansControllerCommitCopyLoan201ResponseBuilder b),
  ]) = _$LibraryCopyLoansControllerCommitCopyLoan201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryCopyLoansControllerCommitCopyLoan201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCopyLoansControllerCommitCopyLoan201Response>
  get serializer =>
      _$LibraryCopyLoansControllerCommitCopyLoan201ResponseSerializer();
}

class _$LibraryCopyLoansControllerCommitCopyLoan201ResponseSerializer
    implements
        PrimitiveSerializer<
          LibraryCopyLoansControllerCommitCopyLoan201Response
        > {
  @override
  final Iterable<Type> types = const [
    LibraryCopyLoansControllerCommitCopyLoan201Response,
    _$LibraryCopyLoansControllerCommitCopyLoan201Response,
  ];

  @override
  final String wireName =
      r'LibraryCopyLoansControllerCommitCopyLoan201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCopyLoansControllerCommitCopyLoan201Response object, {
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
      specifiedType: const FullType(LibraryCopyLoanView),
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
    LibraryCopyLoansControllerCommitCopyLoan201Response object, {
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
    required LibraryCopyLoansControllerCommitCopyLoan201ResponseBuilder result,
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
                    specifiedType: const FullType(LibraryCopyLoanView),
                  )
                  as LibraryCopyLoanView;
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
  LibraryCopyLoansControllerCommitCopyLoan201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCopyLoansControllerCommitCopyLoan201ResponseBuilder();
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
