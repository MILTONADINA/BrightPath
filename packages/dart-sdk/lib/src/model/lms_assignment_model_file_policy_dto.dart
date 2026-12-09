//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_file_policy_dto.g.dart';

/// LmsAssignmentModelFilePolicyDto
///
/// Properties:
/// * [allowedCategories]
/// * [maxFiles]
/// * [maxBytes]
/// * [accessibilityTextRequired]
/// * [transferMode]
@BuiltValue()
abstract class LmsAssignmentModelFilePolicyDto
    implements
        Built<
          LmsAssignmentModelFilePolicyDto,
          LmsAssignmentModelFilePolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'allowed_categories')
  BuiltList<String>? get allowedCategories;

  @BuiltValueField(wireName: r'max_files')
  num? get maxFiles;

  @BuiltValueField(wireName: r'max_bytes')
  num? get maxBytes;

  @BuiltValueField(wireName: r'accessibility_text_required')
  bool? get accessibilityTextRequired;

  @BuiltValueField(wireName: r'transfer_mode')
  LmsAssignmentModelFilePolicyDtoTransferModeEnum? get transferMode;
  // enum transferModeEnum {  reserved_upload,  };

  LmsAssignmentModelFilePolicyDto._();

  factory LmsAssignmentModelFilePolicyDto([
    void updates(LmsAssignmentModelFilePolicyDtoBuilder b),
  ]) = _$LmsAssignmentModelFilePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelFilePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelFilePolicyDto> get serializer =>
      _$LmsAssignmentModelFilePolicyDtoSerializer();
}

class _$LmsAssignmentModelFilePolicyDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelFilePolicyDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelFilePolicyDto,
    _$LmsAssignmentModelFilePolicyDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelFilePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelFilePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.allowedCategories != null) {
      yield r'allowed_categories';
      yield serializers.serialize(
        object.allowedCategories,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.maxFiles != null) {
      yield r'max_files';
      yield serializers.serialize(
        object.maxFiles,
        specifiedType: const FullType(num),
      );
    }
    if (object.maxBytes != null) {
      yield r'max_bytes';
      yield serializers.serialize(
        object.maxBytes,
        specifiedType: const FullType(num),
      );
    }
    if (object.accessibilityTextRequired != null) {
      yield r'accessibility_text_required';
      yield serializers.serialize(
        object.accessibilityTextRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.transferMode != null) {
      yield r'transfer_mode';
      yield serializers.serialize(
        object.transferMode,
        specifiedType: const FullType(
          LmsAssignmentModelFilePolicyDtoTransferModeEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelFilePolicyDto object, {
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
    required LmsAssignmentModelFilePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed_categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedCategories.replace(valueDes);
          break;
        case r'max_files':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxFiles = valueDes;
          break;
        case r'max_bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxBytes = valueDes;
          break;
        case r'accessibility_text_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accessibilityTextRequired = valueDes;
          break;
        case r'transfer_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentModelFilePolicyDtoTransferModeEnum,
                    ),
                  )
                  as LmsAssignmentModelFilePolicyDtoTransferModeEnum;
          result.transferMode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelFilePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelFilePolicyDtoBuilder();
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

class LmsAssignmentModelFilePolicyDtoTransferModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reserved_upload')
  static const LmsAssignmentModelFilePolicyDtoTransferModeEnum reservedUpload =
      _$lmsAssignmentModelFilePolicyDtoTransferModeEnum_reservedUpload;

  static Serializer<LmsAssignmentModelFilePolicyDtoTransferModeEnum>
  get serializer => _$lmsAssignmentModelFilePolicyDtoTransferModeEnumSerializer;

  const LmsAssignmentModelFilePolicyDtoTransferModeEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentModelFilePolicyDtoTransferModeEnum> get values =>
      _$lmsAssignmentModelFilePolicyDtoTransferModeEnumValues;
  static LmsAssignmentModelFilePolicyDtoTransferModeEnum valueOf(String name) =>
      _$lmsAssignmentModelFilePolicyDtoTransferModeEnumValueOf(name);
}
