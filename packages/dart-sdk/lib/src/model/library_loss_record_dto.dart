//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_loss_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_record_dto.g.dart';

/// LibraryLossRecordDto
///
/// Properties:
/// * [lossId]
/// * [copyId]
/// * [currentVersion]
/// * [currentKind]
/// * [reviewState]
/// * [versions] - Every appended version, oldest first
@BuiltValue()
abstract class LibraryLossRecordDto
    implements Built<LibraryLossRecordDto, LibraryLossRecordDtoBuilder> {
  @BuiltValueField(wireName: r'loss_id')
  String get lossId;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'current_kind')
  LibraryLossRecordDtoCurrentKindEnum get currentKind;
  // enum currentKindEnum {  lost,  damaged,  };

  @BuiltValueField(wireName: r'review_state')
  LibraryLossRecordDtoReviewStateEnum get reviewState;
  // enum reviewStateEnum {  pending_review,  confirmed,  dismissed,  };

  /// Every appended version, oldest first
  @BuiltValueField(wireName: r'versions')
  BuiltList<LibraryLossVersionDto> get versions;

  LibraryLossRecordDto._();

  factory LibraryLossRecordDto([void updates(LibraryLossRecordDtoBuilder b)]) =
      _$LibraryLossRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossRecordDto> get serializer =>
      _$LibraryLossRecordDtoSerializer();
}

class _$LibraryLossRecordDtoSerializer
    implements PrimitiveSerializer<LibraryLossRecordDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLossRecordDto,
    _$LibraryLossRecordDto,
  ];

  @override
  final String wireName = r'LibraryLossRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'loss_id';
    yield serializers.serialize(
      object.lossId,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'current_kind';
    yield serializers.serialize(
      object.currentKind,
      specifiedType: const FullType(LibraryLossRecordDtoCurrentKindEnum),
    );
    yield r'review_state';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(LibraryLossRecordDtoReviewStateEnum),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryLossVersionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLossRecordDto object, {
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
    required LibraryLossRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'loss_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lossId = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'current_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossRecordDtoCurrentKindEnum,
                    ),
                  )
                  as LibraryLossRecordDtoCurrentKindEnum;
          result.currentKind = valueDes;
          break;
        case r'review_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossRecordDtoReviewStateEnum,
                    ),
                  )
                  as LibraryLossRecordDtoReviewStateEnum;
          result.reviewState = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LibraryLossVersionDto),
                    ]),
                  )
                  as BuiltList<LibraryLossVersionDto>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLossRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossRecordDtoBuilder();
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

class LibraryLossRecordDtoCurrentKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lost')
  static const LibraryLossRecordDtoCurrentKindEnum lost =
      _$libraryLossRecordDtoCurrentKindEnum_lost;
  @BuiltValueEnumConst(wireName: r'damaged')
  static const LibraryLossRecordDtoCurrentKindEnum damaged =
      _$libraryLossRecordDtoCurrentKindEnum_damaged;

  static Serializer<LibraryLossRecordDtoCurrentKindEnum> get serializer =>
      _$libraryLossRecordDtoCurrentKindEnumSerializer;

  const LibraryLossRecordDtoCurrentKindEnum._(String name) : super(name);

  static BuiltSet<LibraryLossRecordDtoCurrentKindEnum> get values =>
      _$libraryLossRecordDtoCurrentKindEnumValues;
  static LibraryLossRecordDtoCurrentKindEnum valueOf(String name) =>
      _$libraryLossRecordDtoCurrentKindEnumValueOf(name);
}

class LibraryLossRecordDtoReviewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending_review')
  static const LibraryLossRecordDtoReviewStateEnum pendingReview =
      _$libraryLossRecordDtoReviewStateEnum_pendingReview;
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const LibraryLossRecordDtoReviewStateEnum confirmed =
      _$libraryLossRecordDtoReviewStateEnum_confirmed;
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const LibraryLossRecordDtoReviewStateEnum dismissed =
      _$libraryLossRecordDtoReviewStateEnum_dismissed;

  static Serializer<LibraryLossRecordDtoReviewStateEnum> get serializer =>
      _$libraryLossRecordDtoReviewStateEnumSerializer;

  const LibraryLossRecordDtoReviewStateEnum._(String name) : super(name);

  static BuiltSet<LibraryLossRecordDtoReviewStateEnum> get values =>
      _$libraryLossRecordDtoReviewStateEnumValues;
  static LibraryLossRecordDtoReviewStateEnum valueOf(String name) =>
      _$libraryLossRecordDtoReviewStateEnumValueOf(name);
}
